/* KISEWAY DEMO request-log adapter for the standalone topology view. */
(function (root, factory) {
	'use strict';
	const api = factory();
	if (typeof module === 'object' && module.exports) module.exports = api;
	else root.KisewayTopologyData = api;
})(globalThis, function () {
	'use strict';
	const windows = [10, 20, 30, 60, 180, 300, 1440];
	const priority = { normal: 0, processed: 1, blocked: 2 };
	const kindNames = { client: '클라이언트', request: '요청 · client_id 미기록', user: '사용자', gateway: 'Kiseway Gateway', key: '가상키', route: '개방 경로' };
	const statusNames = { normal: '정상', processed: '가공·오류', blocked: '차단' };
	const safeAttributeNames = new Set([
		'client_id', 'user_agent.name', 'agentgateway.user', 'agentgateway.group',
		'agw.api_key.name', 'agw.route.name', 'agw.route.path', 'agw.request.root_id', 'agw.request.role', 'http.path', 'http.method',
		'agw.policy.decisions', 'agw.policy.changes', 'agw_security_group__file_leg'
	]);

	function searchRequest(minutes, now) {
		return {
			limit: 500,
			timeRange: {
				from: new Date(now - minutes * 60_000).toISOString(),
				to: new Date(now).toISOString()
			},
			includeAttributes: true
		};
	}

	function logAttributes(value) {
		if (typeof value === 'string') {
			try { value = JSON.parse(value); } catch { return {}; }
		}
		return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
	}

	function attributeMap(value) {
		const result = {};
		for (const [key, item] of Object.entries(logAttributes(value))) {
			if (safeAttributeNames.has(key) && item !== null && item !== undefined) result[key] = item;
		}
		return result;
	}

	function isInternalUiLog(log) {
		const routeName = attributeMap(log?.attributes)['agw.route.name'];
		return typeof routeName === 'string' &&
			(routeName === 'internal/ui' || routeName.startsWith('internal/ui-'));
	}

	function decisionsOf(attributes) {
		const report = attributes['agw.policy.decisions'];
		const decisions = Array.isArray(report) ? report : report?.decisions;
		return Array.isArray(decisions) ? decisions.filter(item => item && typeof item === 'object') : [];
	}

	function statusOf(log, decisions) {
		if (log.terminalPolicyRejection) return 'blocked';
		const actions = decisions.map(item => String(item.action || '').toLowerCase());
		if (actions.some(action => ['reject', 'block', 'deny'].includes(action))) return 'blocked';
		if (log.maskingApplied || actions.some(action => ['mask', 'redact', 'remove_field', 'removefield', 'remove', 'filter', 'rewrite_body', 'rewrite', 'replace'].includes(action))) return 'processed';
		if (Number(log.httpStatus) >= 400 || log.error) return 'processed';
		return 'normal';
	}

	function clientNodeId(clientId) {
		return 'C-' + encodeURIComponent(String(clientId));
	}
	const rootIdPattern = /^[a-z][a-z0-9]{0,15}_[a-f0-9]{32}$/;
	const rootPathPattern = /^\/codex\/team-a\/([a-z][a-z0-9]{0,15}_[a-f0-9]{32})\/responses$/;
	const codexIngressPaths = new Set(['/codex/team-a/responses', '/codex/login-token/responses']);
	const canonicalCodexResponse = '/backend-api/codex/responses';
	const codexTextRelay = '/_kiseway/codex-text/responses';
	const parentPaths = new Set(['/v1/responses', '/v1/chat/completions', '/v1/messages', '/claude/team-a/v1/messages']);
	const fileStepPattern = /^\/(?:file-processing|module1)\/v1(?:\/|$)/;
	const textInferencePath = /^\/(?:v1\/)?(?:responses|chat\/completions|completions|messages)$/;
	const geminiInferencePath = /^\/v1(?:beta)?\/(?:models|projects\/[^/]+(?:\/[^/]+)*\/models)\/(?:\[[a-fA-F0-9:.]+\](?::\d{1,5})?\/models\/|[^/:\s]+:\d{1,5}\/models\/)?[^/:\s]+(?:\/[^/:\s]+)*:(?:generateContent|streamGenerateContent)$/;
	const vertexMessagesPath = /^\/v1(?:beta)?\/projects\/[^/]+(?:\/[^/]+)*\/publishers\/[^/]+\/models\/[^/:]+:(?:rawPredict|streamRawPredict)$/;
	const isGeminiPrompt = path => geminiInferencePath.test(path) || vertexMessagesPath.test(path);
	const bedrockInferencePath = /^\/model\/[^/]+\/converse(?:-stream)?$/;
	const utilityOperationPath = /^\/(?:v[12](?:beta)?\/)?(?:responses\/compact|messages\/count_tokens|embeddings|rerank|files|audio|images)(?:\/|$)/;
	// Match the prompt operations supported by the Gateway's auth_route aliases.
	const openAiKeyClients = new Set(['codex', 'openai', 'azure', 'bedrock', 'copilot', 'custom', 'openai-compatible']);
	const providerKeyPresets = new Set(['cohere', 'ollama', 'baseten', 'cerebras', 'deepinfra', 'deepseek', 'groq',
		'huggingface', 'mistral', 'openrouter', 'togetherai', 'xai', 'fireworks']);

	function isApiKeyPrompt(client, operation) {
		const openAi = /^(?:\/v1)?\/(?:responses|chat\/completions)$/.test(operation);
		const messages = operation === '/v1/messages';
		const gemini = isGeminiPrompt(operation);
		if (openAiKeyClients.has(client)) return openAi;
		if (client === 'claude' || client === 'anthropic') return messages;
		if (client === 'gemini' || client === 'vertex') return gemini;
		if (providerKeyPresets.has(client)) return openAi || messages || gemini;
		return !client && (messages || gemini || (openAi && !operation.startsWith('/v1/')));
	}

	function isPromptIngress({ log, attributes, path, processCall, fileStep }) {
		if (attributes['http.method'] !== 'POST' || processCall || fileStep) return false;
		const model = log.genAi?.requestModel;
		const route = attributes['agw.route.name'];
		if (model === 'module1-prepared' || model === 'file-processing-prepared'
			|| typeof route === 'string' && /(?:^|\/)Kiseway prepared model$/.test(route)) return false;
		const apiKeyAlias = /^\/(?:([a-z0-9-]+)\/)?api-key(\/.+)$/.exec(path);
		if (apiKeyAlias) return isApiKeyPrompt(apiKeyAlias[1], apiKeyAlias[2]);
		if (utilityOperationPath.test(path) || path.endsWith(':countTokens')) return false;
		return codexIngressPaths.has(path) || path === canonicalCodexResponse
			|| path === '/claude/team-a/v1/messages'
			|| rootPathPattern.test(path)
			|| textInferencePath.test(path) || isGeminiPrompt(path) || bedrockInferencePath.test(path)
			// Custom ingress can identify a prompt through captured user-turn metadata.
			|| log.genAi?.operationName === 'chat' && log.turn?.input === 'user';
	}

	function groupHttpLogs(inputLogs, knownRootIds) {
		const rootRows = (knownRootIds || []).map(value => typeof value === 'string' ? { request_id: value } : value)
			.filter(row => row && typeof row.request_id === 'string' && rootIdPattern.test(row.request_id));
		const roots = new Set(rootRows.map(row => row.request_id));
		const rootDetails = new Map(rootRows.map(row => [row.request_id, {
			fileAt: Number.isFinite(row.at) ? Math.trunc(row.at * 1000) : null,
			fileMaskAt: Number.isFinite(row.file_mask_at) ? Math.trunc(row.file_mask_at * 1000) : null,
			fileType: typeof row.file_type === 'string' && /^\.[a-z0-9]{1,10}$/.test(row.file_type) ? row.file_type : null,
			fileStage: typeof row.stage === 'string' && /^[a-z0-9_]{1,64}$/.test(row.stage) ? row.stage : null,
			fileState: ['complete', 'running', 'failed'].includes(row.state) ? row.state : null,
			fileReason: typeof row.reason_code === 'string' && /^[A-Z0-9_]{1,64}$/.test(row.reason_code) ? row.reason_code : null
		}]));
		const entries = [];
		const textRelays = new Map();
		const processTraces = new Set();
		const responseTraces = new Set();
		for (const log of inputLogs || []) {
			if (!log || typeof log.id !== 'string' || !log.id.trim()) continue;
			const rawAttributes = logAttributes(log.attributes);
			const attributes = attributeMap(rawAttributes);
			const maskingApplied = rawAttributes['agw.ai.mask_applied'] === true;
			const maskRoot = rawAttributes['agw.ai.mask_root_id'];
			const maskRootId = maskingApplied && typeof maskRoot === 'string' && rootIdPattern.test(maskRoot) ? maskRoot : null;
			const recordedPath = attributes['http.path'];
			const path = typeof recordedPath === 'string' ? recordedPath.split('?')[0].replace(/\/+$/, '') : '';
			const pathRoot = typeof recordedPath === 'string' ? recordedPath.match(rootPathPattern)?.[1] : undefined;
			const claimedRoot = attributes['agw.request.root_id'];
			const candidateRoot = claimedRoot ?? pathRoot;
			const explicitRoot = typeof candidateRoot === 'string' && rootIdPattern.test(candidateRoot)
				&& (!pathRoot || claimedRoot == null || claimedRoot === pathRoot) ? candidateRoot : null;
			const role = attributes['agw.request.role'];
			if (path === codexTextRelay) {
				if (explicitRoot && role === 'child') {
					if (!textRelays.has(explicitRoot)) textRelays.set(explicitRoot, []);
					textRelays.get(explicitRoot).push({ log, attributes, maskingApplied });
				}
				continue;
			}
			const processCall = Boolean(maskRootId) || role === 'child' || attributes['agw_security_group__file_leg'] === 'provider';
			const fileStep = fileStepPattern.test(path);
			const response = role !== 'parent' && parentPaths.has(path);
			if (explicitRoot) roots.add(explicitRoot);
			if (maskRootId) roots.add(maskRootId);
			if (log.traceId && (processCall || fileStep)) processTraces.add(log.traceId);
			if (log.traceId && response) responseTraces.add(log.traceId);
			entries.push({ log, attributes, path, candidateRoot, explicitRoot, role, processCall, fileStep, response, maskingApplied, maskRootId });
		}
		const rootByTrace = new Map();
		for (const id of roots) {
			const trace = id.slice(id.lastIndexOf('_') + 1);
			rootByTrace.set(trace, rootByTrace.has(trace) ? null : id);
		}
		const groups = new Map();
		for (const entry of entries) {
			const { log, candidateRoot, explicitRoot, processCall, fileStep, response, maskRootId } = entry;
			const rootId = maskRootId || explicitRoot || (candidateRoot == null ? rootByTrace.get(log.traceId) : null);
			const waitingForRoot = candidateRoot == null && (fileStep || response)
				&& processTraces.has(log.traceId) && responseTraces.has(log.traceId);
			// Both file steps and model calls can arrive before their parent supplies the root ID.
			if (!rootId && (processCall || waitingForRoot)) continue;
			const id = rootId || log.id;
			if (!groups.has(id)) groups.set(id, []);
			groups.get(id).push(entry);
		}
		return [...groups].map(([rootId, members]) => {
			const isCorrelatedRoot = roots.has(rootId);
			const byStart = (a, b) => String(a.log.startedAt).localeCompare(String(b.log.startedAt));
			const ordered = members.sort(byStart);
			const completedAt = ({ log }) => String(log.completedAt || log.startedAt);
			const parent = isCorrelatedRoot ? ordered.filter(entry => entry.role !== 'policy-replay' && (
				(codexIngressPaths.has(entry.path) && entry.explicitRoot === rootId)
				|| entry.path === '/codex/team-a/' + rootId + '/responses'
				|| (entry.explicitRoot === rootId && entry.role === 'parent')
			)).sort((a, b) => completedAt(b).localeCompare(completedAt(a)))[0] : undefined;
			const primary = parent || ordered.find(entry => entry.attributes['agw.api_key.name']) || ordered[0];
			const latest = ordered.reduce((current, entry) => completedAt(entry) > completedAt(current) ? entry : current).log;
			const observedStart = Date.parse(ordered[0].log.startedAt || '');
			const observedEnd = Date.parse(latest.completedAt || latest.startedAt || '');
			const attributes = { ...primary.attributes };
			const parentStart = Date.parse(parent?.log.startedAt);
			const parentEnd = Date.parse(parent?.log.completedAt);
			const withinParentAttempt = entry => Date.parse(entry.log.startedAt) >= parentStart
				&& Date.parse(entry.log.completedAt) <= parentEnd;
			const codexParent = parent?.path === canonicalCodexResponse || codexIngressPaths.has(parent?.path);
			const relayCalls = codexParent ? textRelays.get(rootId) || [] : [];
			const matchedRelays = relayCalls.filter(entry => withinParentAttempt(entry)
				&& entry.log.httpStatus === parent.log.httpStatus);
			const relay = matchedRelays.length === 1 ? matchedRelays[0] : null;
			if (parent?.role === 'parent' && parent.path !== canonicalCodexResponse && !attributes['agw.api_key.name']) {
				const keyNames = new Set(ordered.filter(entry => entry.processCall && withinParentAttempt(entry))
					.map(entry => entry.attributes['agw.api_key.name'])
					.filter(name => typeof name === 'string' && name.trim()).map(name => name.trim()));
				if (keyNames.size === 1) attributes['agw.api_key.name'] = keyNames.values().next().value;
			}
			const file = rootDetails.get(rootId);
			const fileMaskingApplied = file?.fileMaskAt != null && file.fileMaskAt >= parentStart && file.fileMaskAt <= parentEnd;
			const relaySuccess = relay && parent.log.httpStatus >= 200 && parent.log.httpStatus < 300;
			const maskingApplied = primary.maskingApplied || fileMaskingApplied || Boolean(relaySuccess && relay.maskingApplied) || ordered.some(entry => entry.maskRootId === rootId
				&& withinParentAttempt(entry) && entry.log.httpStatus >= 200 && entry.log.httpStatus < 300);
			const isRejection = item => ['reject', 'block', 'deny'].includes(String(item.action || '').toLowerCase());
			const relayDecisions = relay ? decisionsOf(relay.attributes).filter(decision =>
				isRejection(decision) ? parent.log.httpStatus === 403 : relaySuccess) : [];
			const ownDecisions = ordered.flatMap(entry => decisionsOf(entry.attributes));
			const decisions = [...ownDecisions, ...relayDecisions];
			// The file host confirms the final outcome even if no policy-bearing child was logged.
			const terminalPolicyRejection = parent?.log.httpStatus === 403
				&& file?.fileState === 'failed'
				&& (file.fileStage === 'file_policy_blocked' || (file.fileStage === 'request_failed' && file.fileReason === 'POLICY_REJECTED'))
				&& file.fileAt !== null && file.fileAt >= parentStart && file.fileAt <= parentEnd;
			const statusDecisions = parent
				? [...ownDecisions.filter(item => !isRejection(item)), ...decisionsOf(parent.attributes).filter(isRejection), ...relayDecisions]
				: decisions;
			if (decisions.length) attributes['agw.policy.decisions'] = { version: 1, decisions };
			return {
				...primary.log, id: rootId, attributes,
				genAi: relay ? { ...relay.log.genAi, ...primary.log.genAi } : primary.log.genAi,
				httpLogs: (relayCalls.length ? [...ordered, ...relayCalls].sort(byStart) : ordered).map(entry => entry.log),
				statusDecisions, terminalPolicyRejection, maskingApplied, isCorrelatedRoot, motionReady: isCorrelatedRoot ? Boolean(parent) : !primary.fileStep,
				isPrompt: (!isCorrelatedRoot || Boolean(parent)) && isPromptIngress(primary),
				...file,
				completedAt: latest.completedAt || latest.startedAt,
				durationMs: isCorrelatedRoot && Number.isFinite(observedStart) && Number.isFinite(observedEnd)
					? Math.max(0, observedEnd - observedStart) : primary.log.durationMs,
				// An expected internal retry is not the final outcome of the user request.
				httpStatus: primary.log.httpStatus,
				error: primary.log.error
			};
		});
	}

	function build(inputLogs, now = Date.now(), knownRootIds = [], { promptOnly = false } = {}) {
		const requests = [];
		const clients = new Map(), requestNodes = new Map(), users = new Map(), keys = new Map(), routes = new Map();
		let unassignedCount = 0;
		for (const raw of groupHttpLogs(inputLogs, knownRootIds)) {
			if (promptOnly && !raw.isPrompt) continue;
			const attributes = attributeMap(raw.attributes);
			const clientIdentity = typeof attributes.client_id === 'string' ? attributes.client_id.trim() : '';
			const requestId = String(raw.id || '').trim();
			const userIdentity = typeof attributes['agentgateway.user'] === 'string' ? attributes['agentgateway.user'].trim() : '';
			const keyName = typeof attributes['agw.api_key.name'] === 'string' ? attributes['agw.api_key.name'].trim() : '';
			const routeName = typeof attributes['agw.route.name'] === 'string' ? attributes['agw.route.name'].trim() : '';
			const routePath = typeof attributes['agw.route.path'] === 'string' ? attributes['agw.route.path'].trim() : '';
			const clientId = clientIdentity ? clientNodeId(clientIdentity) : null;
			const requestNodeId = !clientId && requestId ? 'Q:' + encodeURIComponent(requestId) : null;
			const sourceId = clientId || requestNodeId || 'G-001';
			const userId = userIdentity ? 'U:' + userIdentity : null;
			const keyId = keyName ? 'K:' + keyName : null;
			const routeIdentity = routeName || routePath;
			const routeId = !keyId && routeIdentity ? 'R:' + routeIdentity : null;
			const decisions = decisionsOf(attributes);
			const kind = statusOf(raw, raw.statusDecisions || decisions);
			const at = Date.parse(raw.completedAt || raw.startedAt || '');
			const record = {
				id: requestId, at: Number.isFinite(at) ? at : now,
				durationMs: typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) && raw.durationMs >= 0 ? raw.durationMs : null, httpStatus: raw.httpStatus ?? null,
				traceId: raw.traceId || null, error: raw.error || null,
				attributes, clientId, clientIdentity: clientIdentity || null, requestNodeId, sourceId, userId,
				userIdentity: userIdentity || null, userGroup: attributes['agentgateway.group'] || null,
				keyId, keyName: keyName || null, routeId, routeName: routeName || null,
				routePath: routePath || null, requestPath: attributes['http.path'] || null,
				method: attributes['http.method'] || null, decisions, policy: { decisions }, maskingApplied: raw.maskingApplied, kind, raw,
				httpLogs: raw.httpLogs, isCorrelatedRoot: raw.isCorrelatedRoot, motionReady: raw.motionReady,
				fileType: raw.fileType || null, fileStage: raw.fileStage || null,
				fileState: raw.fileState || null, fileReason: raw.fileReason || null
			};
			const genAi = raw.genAi && typeof raw.genAi === 'object' ? raw.genAi : {};
			const provider = typeof genAi.providerName === 'string' ? genAi.providerName.trim() : '';
			record.providerName = provider === 'gcp.gemini' ? 'Gemini' : provider === 'gcp.vertex_ai' ? 'Vertex AI' : provider || null;
			record.requestModel = typeof genAi.requestModel === 'string' ? genAi.requestModel.trim() || null : null;
			record.responseModel = typeof genAi.responseModel === 'string' ? genAi.responseModel.trim() || null : null;
			record.completedAt = typeof raw.completedAt === 'string' ? raw.completedAt : null;
			if (!clientId) unassignedCount++;
			if (clientId) {
				if (!clients.has(clientId)) clients.set(clientId, { id: clientId, kind: 'client', name: attributes['user_agent.name'] || '클라이언트', clientIdentity, parent: 'clients' });
				else if (!clients.get(clientId).name && attributes['user_agent.name']) clients.get(clientId).name = attributes['user_agent.name'];
			}
			if (requestNodeId && !requestNodes.has(requestNodeId)) requestNodes.set(requestNodeId, { id: requestNodeId, kind: 'request', name: '요청 ' + requestId.slice(-12), requestId, clientIdentity: null, parent: 'clients' });
			if (userId && !users.has(userId)) users.set(userId, { id: userId, kind: 'user', name: userIdentity, identity: userIdentity, group: attributes['agentgateway.group'] || null, parent: 'clients' });
			if (keyId && !keys.has(keyId)) keys.set(keyId, { id: keyId, kind: 'key', name: keyName, parent: 'G-001' });
			if (!keyId && routeId && !routes.has(routeId)) routes.set(routeId, { id: routeId, kind: 'route', name: routeName || routePath, path: routePath || routeName, routeName: routeName || null, parent: 'G-001' });
			requests.push(record);
		}

		requests.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
		const clientList = [...clients.values()].sort((a, b) => a.id.localeCompare(b.id));
		const requestList = [...requestNodes.values()].sort((a, b) => a.requestId.localeCompare(b.requestId));
		const userList = [...users.values()].sort((a, b) => a.id.localeCompare(b.id));
		const keyList = [...keys.values()].sort((a, b) => a.id.localeCompare(b.id));
		const routeList = [...routes.values()].sort((a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id));
		const clientColumns = 12, clientRows = Math.max(1, Math.ceil(clientList.length / clientColumns));
		const requestColumns = 28, requestRows = Math.max(1, Math.ceil(requestList.length / requestColumns));
		const userColumns = 12, userRows = Math.max(1, Math.ceil(userList.length / userColumns));
		const keyColumns = 8, keyRows = Math.max(1, Math.ceil(keyList.length / keyColumns));
		const routeRows = Math.max(1, routeList.length);
		const clientDepth = Math.max(600, clientRows * 42 + requestRows * 22 + userRows * 24 + 230);
		const kisewayDepth = Math.max(740, keyRows * 44 + routeRows * 52 + 440);
		const plates = [
			{ id: 'clients', title: 'CLIENTS', subtitle: '클라이언트 · 사용자', position: [-660, -12, 0], size: [730, 16, clientDepth] },
			{ id: 'kiseway', title: 'KISEWAY', subtitle: 'Gateway · 가상키 · 개방 경로', position: [660, -12, 0], size: [730, 16, kisewayDepth] }
		];
		const groups = [
			{ id: 'users', title: 'OBSERVED USERS', position: [-660, 1, clientDepth / 2 - (userRows * 24) / 2 - 52], size: [680, 8, Math.max(74, userRows * 24 + 24)] },
			{ id: 'keys', title: 'VIRTUAL API KEYS', position: [660, 1, kisewayDepth / 2 - (keyRows * 44) / 2 - 72], size: [670, 8, Math.max(96, keyRows * 44 + 42)] },
			{ id: 'routes', title: 'OPEN ROUTES', position: [660, 1, -kisewayDepth / 2 + (routeRows * 52) / 2 + 54], size: [670, 8, Math.max(92, routeRows * 52 + 36)] },
			{ id: 'gateway', title: 'GATEWAY', position: [660, 2, 0], size: [180, 12, 104] }
		];
		const tiles = [], nodes = [];
		clientList.forEach((node, index) => {
			const column = index % clientColumns, row = Math.floor(index / clientColumns);
			const x = -660 + (column - (clientColumns - 1) / 2) * 56;
			const z = -clientDepth / 2 + 104 + row * 42;
			node.position = [x, 13, z]; node.size = [13, 14, 13]; node.order = index;
			tiles.push({ position: [x, 0, z + 3], size: [43, 6, 34], clientId: node.id });
		});
		requestList.forEach((node, index) => {
			const column = index % requestColumns, row = Math.floor(index / requestColumns);
			const rowCount = Math.min(requestColumns, requestList.length - row * requestColumns);
			node.position = [-660 + (column - (rowCount - 1) / 2) * 25, 12, -clientDepth / 2 + 142 + clientRows * 42 + row * 22];
			node.size = [8, 10, 8]; node.order = index;
		});
		userList.forEach((node, index) => {
			const column = index % userColumns, row = Math.floor(index / userColumns);
			node.position = [-660 + (column - (userColumns - 1) / 2) * 53, 12, clientDepth / 2 - 94 - row * 24];
			node.size = [8, 9, 8]; node.order = index;
		});
		const gateway = { id: 'G-001', kind: 'gateway', name: 'Kiseway', description: '시연용 관측 로그가 기록된 Kiseway Gateway', parent: 'kiseway', position: [660, 29, 0], size: [48, 40, 48], order: 0 };
		keyList.forEach((node, index) => {
			const column = index % keyColumns, row = Math.floor(index / keyColumns);
			node.position = [660 + (column - (keyColumns - 1) / 2) * 76, 15, kisewayDepth / 2 - 122 - row * 44];
			node.size = [17, 20, 17]; node.order = index;
		});
		routeList.forEach((node, index) => {
			node.position = [660 + ((index % 2) ? 172 : -172), 17, -kisewayDepth / 2 + 126 + Math.floor(index / 2) * 58];
			node.size = [24, 26, 24]; node.order = index;
		});
		nodes.push(...clientList, ...requestList, ...userList, gateway, ...keyList, ...routeList);
		const nodeById = new Map(nodes.map(node => [node.id, node]));
		const requestById = new Map(requests.map(record => [record.id, record]));

		function edgeTarget(record) { return record.keyId || (!record.keyId ? record.routeId : null); }
		function edgeId(record) { const target = edgeTarget(record); return target ? record.sourceId + '|' + target + (record.clientId ? '|Q:' + encodeURIComponent(record.id) : '') : null; }
		function unique(records) {
			const byId = new Map();
			for (const record of records) {
				const previous = byId.get(record.id);
				if (!previous || priority[record.kind] > priority[previous.kind]) byId.set(record.id, record);
			}
			return [...byId.values()];
		}
		function counts(records) {
			return unique(records).reduce((result, record) => { result.total++; result[record.kind]++; return result; }, { total: 0, normal: 0, processed: 0, blocked: 0 });
		}
		function aggregate(records) {
			const grouped = new Map();
			for (const record of unique(records)) {
				const id = edgeId(record); if (!id) continue;
				if (!grouped.has(id)) grouped.set(id, { id, from: record.sourceId, to: edgeTarget(record), kind: 'normal', requests: [] });
				const edge = grouped.get(id); edge.requests.push(record);
				if (priority[record.kind] > priority[edge.kind]) edge.kind = record.kind;
			}
			return [...grouped.values()].map(edge => ({ ...edge, counts: counts(edge.requests) }));
		}
		function unlinkedCount(records) {
			return unique(records).filter(record => !edgeTarget(record)).length;
		}
		function pathIds(record) {
			return [record.sourceId, 'G-001', record.keyId || record.routeId, record.userId].filter((id, index, all) => id && all.indexOf(id) === index);
		}
		function forSelection(selection, records) {
			if (!selection) return records;
			if (selection.type === 'request') return records.filter(record => record.id === selection.id);
			if (selection.type === 'edge') return records.filter(record => edgeId(record) === selection.id);
			const node = nodeById.get(selection.id); if (!node) return [];
			if (node.kind === 'gateway') return records;
			const field = { client: 'clientId', request: 'requestNodeId', user: 'userId', key: 'keyId', route: 'routeId' }[node.kind];
			return records.filter(record => record[field] === node.id);
		}
		function inWindow(minutes, end = now, source = requests) {
			const start = end - minutes * 60_000;
			return unique(source.filter(record => record.at >= start && record.at <= end));
		}
		function rules(records) {
			const result = new Map();
			for (const record of unique(records)) for (const decision of record.decisions) {
				const sources = Array.isArray(decision.sources) ? decision.sources : [];
				const origin = sources.map(source => [source.pack_id, source.policy_id, source.function_id].filter(Boolean).join(' · ')).filter(Boolean).join(', ');
				const key = [decision.direction, decision.action, origin || 'configured policy'].join('|');
				if (!result.has(key)) result.set(key, { rule: origin || decision.action, label: decision.action, phase: decision.direction, mechanism: origin || 'Gateway policy', kind: record.kind, count: 0, records: [] });
				const item = result.get(key); item.count++; item.records.push(record);
				if (priority[record.kind] > priority[item.kind]) item.kind = record.kind;
			}
			return [...result.values()].sort((a, b) => priority[b.kind] - priority[a.kind] || b.count - a.count);
		}

		return {
			now, snapshot: now, requests,
			httpLogCount: promptOnly ? requests.reduce((count, record) => count + record.httpLogs.length, 0) : (inputLogs || []).length,
			nodes, nodeById, requestById, plates, groups, tiles,
			unassignedCount, windows, priority, kindNames, statusNames,
			edgeId, pathIds, unique, counts, aggregate, unlinkedCount, forSelection, inWindow, rules
		};
	}

	return { windows, priority, kindNames, statusNames, searchRequest, isInternalUiLog, attributeMap, groupHttpLogs, build };
});
