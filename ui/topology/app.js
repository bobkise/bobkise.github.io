/* KISEWAY DEMO request-log topology view. Request and policy details come from /api/logs/search. */
(() => {
	'use strict';
	const D = window.KisewayTopologyData;
	const $ = selector => document.querySelector(selector);
	const icon = name => window.KISEWAY_ICONS[name] || '';
	const params = new URLSearchParams(window.location.search);
	const logoUrl = params.get('logo');
	const apiBase = (params.get('apiBase') || '').replace(/\/$/, '');
	const embedded = params.get('embed') === '1';
	let sourceOrigin = window.location.host;
	try { sourceOrigin = new URL(apiBase || window.location.origin, window.location.origin).host; } catch {}
	document.addEventListener('DOMContentLoaded', () => { $('#source-origin').textContent = 'API 요청 ' + sourceOrigin; }, { once: true });
	if (embedded) document.documentElement.classList.add('embedded');
	const exploreEnabled = params.get('explore') === '1';
	if (exploreEnabled) document.documentElement.classList.add('explore-enabled');
	if (logoUrl) {
		try { const logo = new URL(logoUrl, window.location.origin); if (logo.origin === window.location.origin && logo.pathname.endsWith('.svg')) document.querySelectorAll('[data-kiseway-logo]').forEach(image => image.src = logo.href); } catch {}
	}
	const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
	const number = value => Number(value || 0).toLocaleString('ko-KR');
	const clock = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
	const date = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit' });
	const at = value => clock.format(value);
	const dateAt = value => date.format(value) + ' ' + at(value);
	const windowName = minutes => minutes < 60 ? minutes + '분' : minutes / 60 + '시간';
	const glyph = { client: 'Bot', request: 'CircleDot', user: 'Users', gateway: 'Network', key: 'KeyRound', route: 'Route' };
	const trafficPollMs = 2_000;
	const trafficOverlapMs = 15_000;
	const fullRefreshMs = 60_000;
	let initialMinutes = 10;
	try { const saved = Number(sessionStorage.getItem('kiseway.topology.minutes')); if (D.windows.includes(saved)) initialMinutes = saved; } catch {}
	const state = { minutes: initialMinutes, view: '3d', includeInternalUi: false, selection: null, history: [], tab: 'overview', logQuery: '', logKind: 'all', logSort: 'time', logLimit: 20, expanded: new Set() };
	state.layout = exploreEnabled ? 'command' : 'clients';
	let sceneData = null, graphDirty = false;
	let data = D.build([], Date.now()), records = [], edges = [], graph = null, explorer = null, toastTimer, truncated = false, loadGeneration = 0, lastGraphWindow = null, correlationAvailable = false, correlationTruncated = false;
	let loadedLogs = [], knownRootRows = [], targetedLogs = [], loadedAt = Date.now(), hasLoadedLogs = false, hiddenInternalUiCount = 0;
	let fullLoadAt = 0, pollInFlight = false, lookupGeneration = 0;
	const observedTrafficIds = new Set();
	let renderedSnapshot = '';
	let frameHeightPending = false;
	function scheduleFrameHeight() {
		if (!embedded || window.parent === window || state.view === '3d' || frameHeightPending) return;
		frameHeightPending = true;
		requestAnimationFrame(() => {
			frameHeightPending = false;
			if (state.view === '3d') return;
			const height = Math.ceil(document.body.getBoundingClientRect().height);
			if (height > 0) window.parent.postMessage({ source: 'kiseway-topology', action: 'content-height', view: state.view, height }, window.location.origin);
		});
	}
	const attemptedRootLookups = new Set();
	const rootIdPattern = /^(?:docx|file)_[a-f0-9]{32}$/;
	let hostThemeRoot = null;
	try { if (window.parent !== window) hostThemeRoot = window.parent.document.documentElement; } catch {}
	function syncHostTheme() {
		const theme = (hostThemeRoot?.dataset.theme || params.get('theme')) === 'dark' ? 'dark' : 'light';
		if (document.documentElement.dataset.theme === theme) return;
		document.documentElement.dataset.theme = theme;
		graph?.setTheme(theme);
	}
	syncHostTheme();
	if (hostThemeRoot) new MutationObserver(syncHostTheme).observe(hostThemeRoot, { attributes: true, attributeFilter: ['data-theme'] });

	function setSourceStatus(status, message) {
		explorer?.setConnection(status);
		if (status !== 'connected') { graph?.clearTraffic(); explorer?.clearTraffic(); }
		const element = $('#source-status');
		element.dataset.state = status;
		element.querySelector('b').textContent = status === 'connected' ? '연결됨' : status === 'loading' ? '불러오는 중' : '연결 오류';
		element.title = (message ? message + ' · ' : '') + '브라우저 API 요청 주소 ' + sourceOrigin + ' (개발 프록시 사용 시 실제 관리 포트와 다를 수 있음)';
		const alert = $('#log-error');
		alert.textContent = status === 'error' ? message || '로그 API에 연결하지 못했습니다.' : '';
		alert.hidden = status !== 'error';
	}
	function restoreFocusAfterUpdate(container) {
		const active = document.activeElement;
		if (!container.contains(active)) return () => {};
		const attribute = active.getAttributeNode('id') || [...active.attributes].find(item => item.name.startsWith('data-'));
		if (!attribute) return () => {};
		const selector = '[' + attribute.name + '="' + CSS.escape(attribute.value) + '"]';
		const cursor = active.id === 'log-search' ? [active.selectionStart, active.selectionEnd] : null;
		return () => {
			const next = container.querySelector(selector);
			if (!next || next === active) return;
			next.focus({ preventScroll: true });
			if (cursor) next.setSelectionRange(...cursor);
		};
	}
	function showsOnlyPrompts(view = state.view) {
		return view === 'command' || (view === '3d' && state.layout === 'command');
	}
	function applyLoadedLogs({ forceFit = false, preservePanel = false } = {}) {
		const restoreGraphFocus = restoreFocusAfterUpdate($('#graph-accessibility'));
		const restoreSearchFocus = restoreFocusAfterUpdate($('#search-results'));
		const allLogs = loadedLogs.concat(targetedLogs);
		const visibleLogs = state.includeInternalUi ? allLogs : allLogs.filter(log => !D.isInternalUiLog(log));
		hiddenInternalUiCount = allLogs.length - visibleLogs.length;
		const promptOnly = showsOnlyPrompts();
		$('#include-internal-ui').disabled = promptOnly;
		const snapshot = JSON.stringify([visibleLogs, knownRootRows, state.minutes, state.includeInternalUi, state.layout, promptOnly]);
		if (preservePanel && snapshot === renderedSnapshot) {
			data.snapshot = loadedAt;
			explorer?.setData(data, records, { minutes: state.minutes, truncated, loadedAt, correlationAvailable, correlationTruncated, preserveState: true });
			setSourceStatus('connected', sourceSummary()); renderInventory();
			return;
		}
		renderedSnapshot = snapshot;
		data = D.build(visibleLogs, loadedAt, knownRootRows, { promptOnly });
		records = data.inWindow(state.minutes, loadedAt);
		edges = data.aggregate(records);
		if (state.selection?.type === 'edge' && !edges.some(edge => edge.id === state.selection.id)) state.selection = null;
		if (state.selection?.type === 'node' && !data.nodeById.has(state.selection.id)) state.selection = null;
		if (state.selection?.type === 'request' && !data.requestById.has(state.selection.id)) state.selection = null;
		if (!preservePanel) state.history = [];
		const firstGraph = !graph;
		sceneData = state.layout === 'command' ? window.KisewayCommand3D.build(data, records, window.KisewayTopologyExplore.buildCommand(records)) : data;
		if (state.selection?.type === 'command' && !sceneData.nodeById.has(state.selection.id)) state.selection = null;
		if (graph) { if (state.view === '3d') graph.setData(sceneData); else graphDirty = true; }
		else graph = new window.KisewayTopology3D({ canvas: $('#network'), labels: $('#label-canvas'), access: $('#graph-accessibility'), tooltip: $('#graph-tooltip'), data: sceneData, onSelect: selectScene });
		explorer?.setData(data, records, { minutes: state.minutes, truncated, loadedAt, correlationAvailable, correlationTruncated, preserveState: preservePanel });
		setSourceStatus('connected', sourceSummary());
		renderScene();
		if (state.view === '3d' && (forceFit || firstGraph || lastGraphWindow !== state.minutes)) graph.fitToView();
		lastGraphWindow = state.minutes;
		renderPanel(!preservePanel);
		renderInventory();
		if ($('#node-search').value.trim()) searchNodes();
		restoreGraphFocus();
		restoreSearchFocus();
	}
	function sourceSummary() {
		const summary = showsOnlyPrompts()
			? records.length + '개 프롬프트 요청 / ' + data.httpLogCount + '개 연결된 HTTP 기록'
			: records.length + '개 요청 (확인된 최초 프롬프트 ' + records.filter(record => record.isCorrelatedRoot).length + '개) / ' + (loadedLogs.length + targetedLogs.length) + '개 Gateway HTTP 로그';
		return summary + ' · ' + records.filter(record => !record.clientId).length + '개 client_id 미기록' + (hiddenInternalUiCount ? ' · 관리 UI 요청 ' + hiddenInternalUiCount + '개 숨김' : '') + (truncated ? ' · 최근 로그 조회 상한 10,000건에 도달' : '') + (targetedLogs.length ? ' · 검색한 요청의 원본 HTTP ' + targetedLogs.length + '건 추가 조회' : '') + (correlationTruncated ? ' · 파일 단계 정보 일부만 조회' : '') + (correlationAvailable ? '' : ' · 파일 단계 정보 미조회');
	}
	async function loadWindow(minutes = state.minutes, liveTraffic = false) {
		state.minutes = minutes;
		if (!liveTraffic) {
			lookupGeneration++;
			attemptedRootLookups.clear();
			try { sessionStorage.setItem('kiseway.topology.minutes', String(minutes)); } catch {}
		}
		const generation = ++loadGeneration;
		const now = Date.now(), logs = [], limit = 500, maxLogs = 10000;
		const previousWindow = hasLoadedLogs && lastGraphWindow === minutes;
		const previousRecords = previousWindow ? records : null;
		const previousSnapshot = loadedAt;
		const windowStart = now - minutes * 60_000;
		const incremental = liveTraffic && previousWindow && now - fullLoadAt < fullRefreshMs;
		const searchStart = incremental ? Math.max(windowStart, previousSnapshot - trafficOverlapMs) : windowStart;
		let knownRootIds = knownRootRows;
		let cursor = null;
		let nextCorrelationAvailable = correlationAvailable, nextCorrelationTruncated = correlationTruncated;
		if (!liveTraffic || !previousWindow) setSourceStatus('loading', 'KISEWAY DEMO에서 최근 ' + windowName(minutes) + ' 요청 로그를 읽는 중입니다.');
		document.querySelectorAll('[data-window]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.window) === minutes)));
		try {
			while (logs.length < maxLogs) {
				const request = D.searchRequest(minutes, now);
				request.timeRange.from = new Date(searchStart).toISOString();
				request.limit = Math.min(limit, maxLogs - logs.length);
				if (cursor) request.cursor = cursor;
				const response = await fetch(apiBase + '/api/logs/search', {
					method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(request), signal: AbortSignal.timeout(30000)
				});
				if (generation !== loadGeneration) return;
				if (!response.ok) throw new Error(response.status + ' ' + response.statusText + (response.status === 503 ? ' · KISEWAY DEMO 요청 로그 DB 설정을 확인하세요.' : ''));
				const page = await response.json();
				if (!Array.isArray(page.logs)) throw new Error('로그 API 응답에 logs 배열이 없습니다.');
				logs.push(...page.logs);
				cursor = page.nextCursor || null;
				if (!cursor || page.logs.length === 0) break;
			}
			if (generation !== loadGeneration) return;
			let refreshRoots = !incremental;
			if (incremental) {
				const loadedIds = new Set(loadedLogs.concat(targetedLogs).map(log => log.id));
				const newCompleted = logs.filter(log => log.completedAt && !loadedIds.has(log.id)
					&& (log.httpStatus === 403 || (log.httpStatus >= 200 && log.httpStatus < 300)));
				// Load file outcomes before a newly completed prompt sends its first light.
				refreshRoots = newCompleted.length > 0 && D.groupHttpLogs(newCompleted, knownRootIds).some(record => {
					if (!record.isCorrelatedRoot || !record.isPrompt) return false;
					if (record.httpStatus === 403) return true;
					const hasCurrentResult = record.fileStage === 'response_ready' && record.fileState === 'complete'
						&& record.fileAt != null && record.fileAt >= Date.parse(record.startedAt)
						&& record.fileAt <= Date.parse(record.completedAt);
					return !record.maskingApplied && !hasCurrentResult;
				});
			}
			if (refreshRoots) {
				try {
					const response = await fetch(apiBase + '/api/file-processing/traces', { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(5000) });
					if (!response.ok) throw new Error('파일 요청 추적 API 오류');
					const source = await response.json();
					if (!Array.isArray(source.traces)) throw new Error('파일 요청 추적 형식 오류');
					knownRootIds = source.traces;
					nextCorrelationAvailable = true;
					nextCorrelationTruncated = source.truncated === true;
				} catch {}
				if (generation !== loadGeneration) return;
			}
			let windowLogs = logs;
			if (incremental) {
				const recentById = new Map(logs.map(log => [log.id, log]));
				for (const log of loadedLogs) {
					const at = Date.parse(log.completedAt || log.startedAt);
					if (at >= windowStart && !recentById.has(log.id)) recentById.set(log.id, log);
				}
				windowLogs = [...recentById.values()];
			} else fullLoadAt = now;
			truncated = (incremental && truncated) || windowLogs.length > maxLogs || (logs.length >= maxLogs && !!cursor);
			correlationAvailable = nextCorrelationAvailable;
			correlationTruncated = nextCorrelationTruncated;
			loadedLogs = windowLogs.slice(0, maxLogs);
			knownRootRows = knownRootIds;
			if (liveTraffic && targetedLogs.length) {
				const windowIds = new Set(loadedLogs.map(log => log.id));
				targetedLogs = targetedLogs.filter(log => !windowIds.has(log.id));
			} else if (!liveTraffic) targetedLogs = [];
			loadedAt = now;
			hasLoadedLogs = true;
			applyLoadedLogs({ preservePanel: liveTraffic });
			if (previousRecords && liveTraffic && !document.hidden) {
				const cutoff = Math.max(previousSnapshot - trafficOverlapMs, searchStart, now - trafficOverlapMs);
				const trafficIds = record => {
					const prefix = record.raw.isPrompt ? 'prompt:' : 'http:';
					return [record.id, ...record.httpLogs.map(log => log.id)].map(id => prefix + id);
				};
				const previousIds = new Set(previousRecords.filter(record => record.motionReady).flatMap(trafficIds));
				const arrivals = [];
				for (const record of records) {
					if (!record.motionReady) continue;
					const ids = trafficIds(record);
					const alreadyObserved = ids.some(id => observedTrafficIds.has(id));
					if (!alreadyObserved && record.at < cutoff) continue;
					if (!alreadyObserved && !ids.some(id => previousIds.has(id))) arrivals.push(record);
					// Remember both identities when an existing HTTP row becomes part of a root request.
					for (const id of ids) {
						observedTrafficIds.add(id);
						if (observedTrafficIds.size > maxLogs) observedTrafficIds.delete(observedTrafficIds.values().next().value);
					}
				}
				if (state.view === '3d') graph?.showTraffic(arrivals.map(record => sceneData.edgeId(record)).filter(Boolean));
				else explorer?.showTraffic(arrivals);
			}
		} catch (error) {
			if (generation !== loadGeneration) return;
			setSourceStatus('error', error.message || '로그 API에 연결하지 못했습니다.');
			if (liveTraffic && previousWindow) return;
			loadedLogs = [];
			targetedLogs = [];
			renderedSnapshot = '';
			hasLoadedLogs = false;
			hiddenInternalUiCount = 0;
			if (!graph) {
				try { graph = new window.KisewayTopology3D({ canvas: $('#network'), labels: $('#label-canvas'), access: $('#graph-accessibility'), tooltip: $('#graph-tooltip'), data, onSelect: selectScene }); }
				catch (renderError) { $('#graph-error').textContent = renderError.message; $('#graph-error').hidden = false; }
			}
			data = D.build([], Date.now()); records = []; edges = [];
			state.selection = null; state.history = [];
			sceneData = state.layout === 'command' ? window.KisewayCommand3D.build(data, records, window.KisewayTopologyExplore.buildCommand(records)) : data;
			if (state.view === '3d') graph?.setData(sceneData); else graphDirty = true;
			explorer?.setData(data, records, { minutes, truncated: false }); renderScene(); renderPanel(true); renderInventory();
		}
	}
	async function pollVisible(view) {
		if (state.view !== view || document.hidden || pollInFlight || $('#source-status').dataset.state === 'loading') return;
		pollInFlight = true;
		try { await loadWindow(state.minutes, true); } finally { pollInFlight = false; }
	}
	async function loadRootOnDemand(rootId) {
		const generation = lookupGeneration;
		const root = knownRootRows.find(row => row.request_id === rootId);
		if (!root) return;
		const traceId = rootId.slice(rootId.lastIndexOf('_') + 1);
		const path = '/codex/team-a/' + rootId + '/responses';
		async function collect(filters) {
			const found = [];
			let cursor = null;
			do {
				const response = await fetch(apiBase + '/api/logs/search', {
					method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ limit: Math.min(500, 10000 - found.length), ...(cursor ? { cursor } : {}), filters, includeAttributes: true })
				});
				if (!response.ok) throw new Error('요청별 Gateway 로그 조회 실패: HTTP ' + response.status);
				const page = await response.json();
				if (!Array.isArray(page.logs)) throw new Error('요청별 Gateway 로그 형식 오류');
				found.push(...page.logs);
				cursor = page.nextCursor || null;
			} while (cursor && found.length < 10000);
			if (cursor) notify('이 요청의 HTTP 로그 조회 상한 10,000건에 도달했습니다.');
			return found;
		}
		const matches = (await Promise.all([
			collect({ traceId }),
			collect({ attributes: { 'agw.request.root_id': rootId } }),
			collect({ attributes: { 'http.path': path } })
		])).flat().filter(log => log.traceId === traceId || D.attributeMap(log.attributes)['agw.request.root_id'] === rootId || D.attributeMap(log.attributes)['http.path'] === path);
		if (generation !== lookupGeneration || !matches.length) return;
		const priorIds = new Set(loadedLogs.concat(targetedLogs).map(log => log.id));
		const additions = [...new Map(matches.map(log => [log.id, log])).values()].filter(log => !priorIds.has(log.id));
		if (!additions.length) return;
		targetedLogs = targetedLogs.concat(additions);
		applyLoadedLogs({ preservePanel: true });
	}
	const selectionLogs = () => state.selection?.type === 'command' ? (sceneData?.nodeById.get(state.selection.id)?.requests || []) : data.forSelection(state.selection, records);
	const kindOf = counts => counts.blocked ? 'blocked' : counts.processed ? 'processed' : counts.normal ? 'normal' : null;
	const badge = (kind, label) => '<span class="pill ' + (kind || 'idle') + '">' + icon(kind === 'blocked' ? 'ShieldX' : kind === 'processed' ? 'ScanEye' : kind === 'normal' ? 'Check' : 'Minus') + escape(label || (kind ? D.statusNames[kind] : '로그 없음')) + '</span>';
	const heading = (title, note = '') => '<div class="section-title">' + escape(title) + '<span>' + escape(note) + '</span></div>';
	const empty = message => '<p class="empty-note">' + escape(message) + '</p>';
	const meta = entries => '<dl class="meta-list">' + entries.map(([label, value]) => '<dt>' + escape(label) + '</dt><dd>' + escape(value === null || value === undefined || value === '' ? '미기록' : value) + '</dd>').join('') + '</dl>';
	function notify(message) { $('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 2500); }
	function metrics(logs) {
		const counts = data.counts(logs);
		return '<div class="metric-grid">' + [['total', '전체'], ['normal', '정상'], ['processed', '가공·오류'], ['blocked', '차단']].map(([key, label]) => '<div class="metric ' + key + '"><b>' + number(counts[key]) + '</b><span>' + label + ' 요청</span></div>').join('') + '</div>';
	}
	function resultSummary(logs, edge = false) {
		const counts = data.counts(logs), kind = kindOf(counts);
		if (!kind) return '<div class="result-card">' + badge(null) + '<p>선택한 기간에 요청 기록이 없습니다.</p></div>';
		const explanation = kind === 'blocked' ? '명시적인 차단 결정 ' + number(counts.blocked) + '건이 포함됐습니다.' : kind === 'processed' ? '마스킹·필터링 또는 HTTP 오류 ' + number(counts.processed) + '건이 포함됐습니다. 시연용 처리 결과는 아래 단계 기록과 원본 로그에서 확인하세요.' : '선택 기간에 기록된 HTTP 요청은 정상 상태입니다.';
		return '<div class="result-card ' + kind + '">' + badge(kind, (edge ? '대표 간선 · ' : '대표 판정 · ') + D.statusNames[kind]) + '<p>' + explanation + '</p></div>';
	}
	function nodeIdentifier(node) { return node?.kind === 'client' ? node.clientIdentity || node.id : node?.kind === 'request' ? node.requestId : node?.id || ''; }
	function edgeEndpoint(node) { return node?.kind === 'request' ? '요청 ' + node.requestId + ' · client_id 미기록' : node?.kind === 'client' ? nodeIdentifier(node) : node?.kind === 'gateway' ? node.name : node?.kind === 'key' ? node.name : node?.kind === 'route' ? node.path : node?.id || ''; }
	function edgeIds(id) { const edge = edges.find(item => item.id === id); return edge ? [edge.from, edge.to] : ['', '']; }
	function ownerLink(id, label = '소속') {
		const node = data.nodeById.get(id); if (!node) return '';
		return '<button type="button" class="owner-link" data-node="' + escape(id) + '">' + icon(glyph[node.kind]) + '<span><small>' + escape(label) + '</small>' + escape(node.name) + ' · ' + escape(nodeIdentifier(node)) + '</span>' + icon('ChevronRight') + '</button>';
	}
	function latest(logs) { return logs.length ? dateAt(Math.max(...logs.map(record => record.at))) : '선택 기간 내 기록 없음'; }
	function listNodes(title, kind, logs) {
		const grouped = new Map(), field = { client: 'clientId', user: 'userId', key: 'keyId', route: 'routeId' }[kind];
		for (const record of logs) { const id = record[field]; if (!id) continue; if (!grouped.has(id)) grouped.set(id, []); grouped.get(id).push(record); }
		const rows = [...grouped].map(([id, items]) => ({ node: data.nodeById.get(id), counts: data.counts(items) })).filter(row => row.node).sort((a, b) => b.counts.total - a.counts.total || a.node.id.localeCompare(b.node.id));
		const key = (state.selection?.id || 'all') + ':' + kind, expanded = state.expanded.has(key), visible = expanded ? rows : rows.slice(0, 12);
		return heading(title, rows.length + '개') + (rows.length ? '<div class="node-list">' + visible.map(({ node, counts }) => '<button type="button" class="node-row" data-node="' + escape(node.id) + '">' + icon(glyph[node.kind]) + '<span><strong>' + escape(nodeIdentifier(node)) + '</strong><small>' + escape(node.name) + '</small></span><b class="tiny-state ' + (kindOf(counts) || 'idle') + '"></b><em>' + number(counts.total) + '건</em></button>').join('') + '</div>' + (rows.length > 12 ? '<button type="button" class="more-button" data-expand="' + escape(key) + '">' + (expanded ? '목록 접기' : '전체 ' + rows.length + '개 보기') + '</button>' : '') : empty('선택한 기간에 관련 기록이 없습니다.'));
	}
	function listConnections(logs) {
		const combinations = data.aggregate(logs).sort((a, b) => D.priority[b.kind] - D.priority[a.kind] || a.id.localeCompare(b.id));
		const key = (state.selection?.id || 'all') + ':connections', expanded = state.expanded.has(key), visible = expanded ? combinations : combinations.slice(0, 12);
		return heading('연결 조합', combinations.length + '개') + (combinations.length ? '<div class="node-list">' + visible.map(edge => { const source = data.nodeById.get(edge.from), target = data.nodeById.get(edge.to); return '<button type="button" class="node-row" data-edge="' + escape(edge.id) + '">' + icon(glyph[target.kind]) + '<span><strong>' + escape(edgeEndpoint(source)) + ' → ' + escape(edgeEndpoint(target)) + '</strong><small>' + escape((source.kind === 'gateway' ? 'client_id 미기록 · ' : '') + (target.kind === 'key' ? target.name : target.path)) + '</small></span><b class="tiny-state ' + edge.kind + '"></b><em>' + number(edge.counts.total) + '건</em></button>'; }).join('') + '</div>' + (combinations.length > 12 ? '<button type="button" class="more-button" data-expand="' + escape(key) + '">' + (expanded ? '목록 접기' : '전체 ' + combinations.length + '개 보기') + '</button>' : '') : empty('선택 기간에 관련 연결이 없습니다.'));
	}
	function findings(logs) {
		const findings = data.rules(logs);
		return heading('가드레일 결정', findings.length + '개') + (findings.length ? findings.map(item => '<div class="guardrail-card ' + item.kind + '"><div class="finding-head"><strong>' + escape(item.label) + '</strong><small>' + number(item.count) + '건</small></div><code>' + escape(item.rule) + '</code><p>' + escape(item.mechanism) + ' · ' + escape(item.phase || '방향 미기록') + '</p></div>').join('') : empty('로그에 기록된 차단·가공 결정이 없습니다.'));
	}
	function decisionDetails(record) {
		if (!record.decisions.length && record.maskingApplied) return empty('마스킹 적용 · 정책 출처 미기록');
		if (!record.decisions.length) return empty(record.kind === 'normal' ? '기록된 가드레일 개입이 없습니다.' : '비정상 HTTP 상태 또는 오류가 기록됐지만 명시적인 가드레일 결정은 없습니다.');
		return record.decisions.map(item => {
			const sources = Array.isArray(item.sources) ? item.sources : [];
			return '<div class="guardrail-card ' + record.kind + '"><div class="finding-head"><strong>' + escape(item.action || '결정') + '</strong><small>' + escape(item.direction || '방향 미기록') + '</small></div>' + (sources.length ? '<ul>' + sources.map(source => {
				const legal = Array.isArray(source.legal_sources) ? source.legal_sources : [];
				return '<li>' + escape([source.pack_id, source.pack_version, source.policy_id, source.function_id].filter(Boolean).join(' · ') || '정책 출처 미기록') + (legal.length ? '<ul>' + legal.map(item => '<li>' + escape([item.law_name, item.provision, item.revision_no].filter(Boolean).join(' · ')) + '</li>').join('') + '</ul>' : '') + '</li>';
			}).join('') + '</ul>' : empty('정책 출처가 로그에 포함되지 않았습니다.')) + '</div>';
		}).join('');
	}
	function nodeOverview(node, logs) {
		if (node.kind === 'request') return requestView(data.requestById.get(node.requestId));
		const counts = data.counts(logs); let details = '';
		if (node.kind === 'client') details = meta([['client_id', node.clientIdentity], ['클라이언트 종류', node.name], ['선택 기간 요청', counts.total], ['마지막 요청', latest(logs)], ['사용자 미기록', logs.filter(record => !record.userId).length]]);
		if (node.kind === 'user') details = meta([['agentgateway.user', node.identity], ['그룹', node.group], ['선택 기간 요청', counts.total], ['마지막 요청', latest(logs)]]);
		if (node.kind === 'gateway') details = meta([['인스턴스', '현재 연결한 KISEWAY DEMO Kiseway'], ['선택 기간 요청', counts.total], ['client_id 미기록 요청', data.unassignedCount], ['관측 클라이언트 ID', data.nodes.filter(item => item.kind === 'client').length], ['client_id 미기록 요청 노드', data.nodes.filter(item => item.kind === 'request').length], ['마지막 요청', latest(logs)]]);
		if (node.kind === 'key') details = meta([['가상키 이름', node.name], ['로그 필드', 'agw.api_key.name'], ['선택 기간 요청', counts.total], ['마지막 사용', latest(logs)]]);
		if (node.kind === 'route') details = meta([['라우트 이름', node.routeName], ['개방 경로', node.path], ['로그 필드', 'agw.route.name · agw.route.path'], ['선택 기간 요청', counts.total], ['마지막 요청', latest(logs)]]);
		return (node.kind === 'gateway' ? '' : ownerLink('G-001', 'Kiseway 연결')) + resultSummary(logs) + metrics(logs) + details + (node.kind === 'gateway' ? '' : listNodes('관측 클라이언트', 'client', logs) + listNodes('관측 사용자', 'user', logs) + listNodes('사용한 가상키', 'key', logs) + listNodes('접속한 개방 경로', 'route', logs)) + listConnections(logs) + findings(logs) + '<button type="button" class="more-button" data-tab="logs">요청 로그 ' + number(logs.length) + '건 보기</button>';
	}
	function edgeOverview(logs) {
		const [sourceId, targetId] = edgeIds(state.selection.id), target = data.nodeById.get(targetId);
		if (!target) return empty('이 연결은 선택 기간에 더 이상 존재하지 않습니다.');
		const targetLabel = target.kind === 'key' ? '가상키' : '개방 경로';
		const source = data.nodeById.get(sourceId), unassigned = source?.kind === 'gateway';
		return ownerLink(sourceId, source?.kind === 'request' ? '요청별 연결 · client_id 미기록' : unassigned ? 'Gateway · client_id 미기록' : '클라이언트') + ownerLink(targetId, targetLabel) + resultSummary(logs, true) + metrics(logs) + meta([['집계 단위', edgeEndpoint(source) + ' ↔ ' + edgeEndpoint(target)], ['client_id', source?.clientIdentity || '미기록'], ['출처 해석', source?.kind === 'request' ? '고유 로그 ID의 요청별 연결 · 개별 클라이언트/세션 신원 미확인' : unassigned ? '요청 ID도 미기록' : '기록된 client_id'], [targetLabel, target.kind === 'key' ? target.name : target.path], ['집계 시작', dateAt(data.snapshot - state.minutes * 60_000)], ['집계 종료', dateAt(data.snapshot)], ['마지막 요청', latest(logs)]]) + findings(logs) + '<button type="button" class="more-button" data-tab="logs">근거 로그 ' + number(logs.length) + '건 보기</button>';
	}
	function requestView(record) {
		if (!record) return empty('요청 로그를 찾을 수 없습니다.');
		const children = heading('시연용 Gateway HTTP 로그', record.httpLogs.length + '건') + record.httpLogs.map(log => {
			const attrs = D.attributeMap(log.attributes);
			return '<button type="button" class="node-row" data-http-log="' + escape(log.id) + '"><span><strong>' + escape(log.id) + '</strong><small>' + escape(attrs['http.path'] || '경로 미기록') + ' · HTTP ' + escape(log.httpStatus ?? '미기록') + '</small></span><span>원본 로그 →</span></button>';
		}).join('');
		return resultSummary([record]) + meta([[record.isCorrelatedRoot ? '최초 프롬프트 ID' : '개별 HTTP 로그 ID', record.id], ['파일 형식', record.fileType], ['파일 단계 종료', record.fileStage], ['파일 단계 상태', record.fileState], ['파일 보류·실패 이유', record.fileReason], ['원본 HTTP 로그', record.httpLogs.length + '건'], ['발생 시각', dateAt(record.at)], [record.isCorrelatedRoot ? 'Gateway 관측 구간' : '처리 시간', record.durationMs === null ? '미기록' : record.durationMs + ' ms'], ['client_id', record.clientIdentity], ['클라이언트 종류', record.attributes['user_agent.name']], ['사용자', record.userIdentity], ['가상키', record.keyName], ['라우트 이름', record.routeName], ['개방 경로', record.routePath], ['대표 HTTP 요청', (record.method || '') + ' ' + (record.requestPath || '')], ['대표 HTTP 상태', record.httpStatus], ['trace_id', record.traceId], ['오류', record.error]]) + '<button type="button" class="more-button" data-request="' + escape(record.id) + '">' + (record.isCorrelatedRoot ? '통합 요청 과정 보기 →' : '원본 HTTP 로그 보기 →') + '</button>' + children + heading('가드레일 세부정보') + decisionDetails(record) + heading('기록된 로그 속성') + meta(Object.entries(record.attributes).filter(([key]) => key !== 'agw.policy.decisions' && key !== 'agw.policy.changes').map(([key, value]) => [key, typeof value === 'object' ? JSON.stringify(value) : value])) + (record.attributes['agw.policy.changes'] ? heading('변경 요약') + '<pre class="policy-changes">' + escape(JSON.stringify(record.attributes['agw.policy.changes'], null, 2)) + '</pre>' : '');
	}
	function logShell() { return '<div class="log-controls"><input id="log-search" type="search" placeholder="요청 ID · client_id · 규칙 검색" aria-label="상세 로그 검색" value="' + escape(state.logQuery) + '"><select id="log-kind" aria-label="로그 결과 필터">' + [['all', '전체 결과'], ['blocked', '차단'], ['processed', '가공·기타 오류'], ['normal', '정상']].map(([value, label]) => '<option value="' + value + '"' + (state.logKind === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select><select id="log-sort" aria-label="로그 정렬"><option value="time"' + (state.logSort === 'time' ? ' selected' : '') + '>최신순</option><option value="priority"' + (state.logSort === 'priority' ? ' selected' : '') + '>차단 → 가공 → 정상</option></select></div><p id="log-caption" class="log-caption"></p><div id="log-list" class="log-list"></div><button type="button" id="logs-more" class="more-button" hidden></button>'; }
	function renderLogList() {
		const target = $('#log-list'); if (!target) return;
		const all = selectionLogs(), query = state.logQuery.toLocaleLowerCase();
		const filtered = all.filter(record => (state.logKind === 'all' || record.kind === state.logKind) && (!query || [record.id, record.clientIdentity, record.userIdentity, record.keyName, record.routeName, record.routePath, record.requestPath, record.error].join(' ').toLocaleLowerCase().includes(query)));
		filtered.sort((a, b) => (state.logSort === 'priority' ? D.priority[b.kind] - D.priority[a.kind] : 0) || b.at - a.at || a.id.localeCompare(b.id));
		$('#log-caption').textContent = '선택 기간 ' + number(all.length) + '건 중 ' + number(filtered.length) + '건 · 요청 ID 단위';
		target.innerHTML = filtered.slice(0, state.logLimit).map(record => '<button type="button" class="log-row" data-request="' + escape(record.id) + '" aria-label="요청 로그 상세 보기: ' + escape(record.id) + '"><span class="log-row-top"><strong>' + escape(record.id) + '</strong>' + badge(record.kind) + '</span><span class="log-row-action">요청 로그 상세 보기 <span aria-hidden="true">→</span></span><small>' + dateAt(record.at) + ' · ' + (record.durationMs === null ? '처리 시간 미기록' : record.durationMs + ' ms') + '<br>' + escape(record.clientIdentity || 'client_id 미기록') + ' · ' + escape(record.userIdentity || '사용자 미기록') + ' · ' + escape(record.keyName || record.routePath || '키·라우트 미기록') + '</small><small class="log-reason">' + escape(record.method || '') + ' ' + escape(record.requestPath || '') + ' · HTTP ' + escape(record.httpStatus ?? '미기록') + '</small></button>').join('') || empty('현재 조건에 해당하는 시연용 요청 로그가 없습니다.');
		$('#logs-more').hidden = filtered.length <= state.logLimit; $('#logs-more').textContent = '로그 더 보기 · ' + number(Math.max(0, filtered.length - state.logLimit)) + '건 남음';
	}
	function panelTitle() {
		const selection = state.selection;
		if (selection.type === 'command') { const node = sceneData.nodeById.get(selection.id); return { category: '관측된 처리 결과', id: node.name, title: node.name, description: '선택한 처리 결과에 해당하는 시연용 요청만 표시합니다.' }; }
		if (selection.type === 'request') { const record = data.requestById.get(selection.id); return { category: record?.isCorrelatedRoot ? '최초 프롬프트 요청' : '개별 HTTP 로그', id: selection.id, title: record?.kind ? D.statusNames[record.kind] + ' 요청' : '요청 로그', description: record?.requestPath || '' }; }
		if (selection.type === 'edge') { const [sourceId, targetId] = edgeIds(selection.id), source = data.nodeById.get(sourceId), target = data.nodeById.get(targetId); return { category: '연결 간선', id: edgeEndpoint(source) + ' ↔ ' + edgeEndpoint(target), title: target?.kind === 'key' ? target.name : target?.path || targetId, description: source?.kind === 'request' ? 'client_id가 없는 요청 로그 한 건과 대상의 연결입니다.' : source?.kind === 'gateway' ? '선택한 시간 범위에서 client_id와 로그 ID 없이 이 대상으로 전달된 요청입니다.' : '선택한 시간 범위에서 이 client_id와 대상 조합으로 기록된 요청입니다.' }; }
		const node = data.nodeById.get(selection.id); return { category: D.kindNames[node.kind], id: nodeIdentifier(node), title: node.kind === 'gateway' ? 'Kiseway' : node.name, description: node.kind === 'client' ? '시연용 요청 헤더에서 관측한 client_id입니다.' : node.kind === 'request' ? '고유 로그 ID의 요청입니다. client_id가 없어 개별 클라이언트 또는 세션 신원은 알 수 없습니다.' : node.kind === 'gateway' ? '현재 관리 UI가 연결된 KISEWAY DEMO Kiseway 인스턴스입니다.' : node.kind === 'route' ? 'KISEWAY DEMO 로그에 기록된 시연용 개방 HTTP 라우트입니다.' : 'KISEWAY DEMO 요청 로그에서 관측한 값입니다.' };
	}
	function renderPanel(reset = false) {
		const panel = $('#details'); panel.hidden = state.view !== '3d' || !state.selection; if (!state.selection) return;
		const restoreFocus = reset ? null : restoreFocusAfterUpdate(panel);
		panel.dataset.tab = state.selection.type === 'request' ? 'request' : state.tab;
		const scroll = $('.detail-scroll')?.scrollTop || 0, title = panelTitle(), logs = selectionLogs();
		let body = '';
		if (state.selection.type === 'request') body = requestView(data.requestById.get(state.selection.id));
		else body = '<div class="detail-tabs" role="tablist" aria-label="상세 보기"><button type="button" role="tab" data-tab="overview" aria-selected="' + (state.tab === 'overview') + '">개요</button><button type="button" role="tab" data-tab="logs" aria-selected="' + (state.tab === 'logs') + '">요청 로그 <small>' + number(logs.length) + '</small></button></div>' + (state.tab === 'logs' ? logShell() : state.selection.type === 'command' ? '<div class="empty-state"><strong>' + number(logs.length) + '개 시연용 요청</strong><p>요청 로그 탭에서 이 항목의 원본 요청과 정책 근거를 확인하세요.</p></div>' : state.selection.type === 'edge' ? edgeOverview(logs) : nodeOverview(data.nodeById.get(state.selection.id), logs));
		panel.innerHTML = '<header class="detail-head">' + (state.history.length ? '<button type="button" class="back-button" data-back aria-label="이전 상세로 돌아가기">←</button>' : icon('ScanSearch')) + '<span>' + escape(title.category) + ' 상세</span><span>최근 ' + windowName(state.minutes) + '</span><button type="button" class="icon-btn" data-close-detail aria-label="상세 닫기">' + icon('X') + '</button></header><div class="detail-scroll"><div class="detail-eyebrow"><span>' + escape(title.id) + '</span><button type="button" class="icon-btn" data-copy="' + escape(title.id) + '" aria-label="ID 복사">' + icon('Copy') + '</button></div><h2 class="detail-title">' + escape(title.title) + '</h2><p class="detail-description">' + escape(title.description) + '</p>' + body + '</div><footer class="detail-footer"><strong>' + dateAt(data.snapshot - state.minutes * 60_000) + ' — ' + at(data.snapshot) + '</strong><br>KISEWAY DEMO 요청 로그 · payload 미조회</footer>';
		renderLogList(); $('.detail-scroll').scrollTop = reset ? 0 : scroll;
		restoreFocus?.();
	}
	function sceneSelection() {
		const related = new Set(), relatedEdges = new Set(); if (!state.selection) return { related, relatedEdges };
		selectionLogs().forEach(record => { data.pathIds(record).forEach(id => related.add(id)); const id = data.edgeId(record); if (id) relatedEdges.add(id); });
		if (state.selection.type === 'node') related.add(state.selection.id);
		if (state.selection.type === 'edge') { edgeIds(state.selection.id).forEach(id => related.add(id)); related.add('G-001'); }
		return { related, relatedEdges };
	}
	function renderScene() {
		const command = state.layout === 'command';
		$('#scene').setAttribute('aria-label', command ? '기존 클라이언트·Kiseway 3D와 추가 처리 결과 영역' : '클라이언트와 Kiseway 두 영역의 3D 토폴로지');
		$('#layout-controls').hidden = !exploreEnabled;
		document.querySelectorAll('[data-layout]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.layout === state.layout)));
		const unlinked = data.unlinkedCount(records);
		const unattributed = records.filter(record => !record.clientIdentity).length;
		$('#inventory').innerHTML = '<span><b id="request-total">' + number(records.length) + '</b> 요청</span><span><b id="connection-total">' + number(edges.length) + '</b> 연결</span>' + '<span title="내부 호출을 포함한 시연용 Gateway HTTP 로그 수"><b>' + number(data.httpLogCount) + '</b> 원본 HTTP</span>' + (unattributed ? '<span title="클라이언트 또는 세션 신원을 확인할 수 없는 요청"><b>' + number(unattributed) + '</b> client_id 미기록</span>' : '') + (unlinked ? '<span title="대상 가상키나 경로가 기록되지 않아 연결선에 포함되지 않은 요청"><b>' + number(unlinked) + '</b> 대상 미기록</span>' : '') + (hiddenInternalUiCount ? '<span><b>' + number(hiddenInternalUiCount) + '</b> 관리 UI 요청 숨김</span>' : '');
		$('#inventory').title = sourceSummary();
		const sourceNotes = [];
		if (!correlationAvailable) sourceNotes.push('파일 단계 정보를 조회하지 못했습니다.');
		if (correlationTruncated) sourceNotes.push('파일 단계 정보는 최근 10,000건까지만 조회했습니다.');
		if (truncated) sourceNotes.push('Gateway HTTP 로그 10,000건 상한: 선택 기간 요청과 연결이 일부만 보입니다.');
		const sourceNote = $('#source-note'); sourceNote.hidden = sourceNotes.length === 0;
		sourceNote.textContent = sourceNotes.join(' · ');
		const emptyTraffic = $('#empty-traffic');
		emptyTraffic.hidden = records.length > 0 || !hasLoadedLogs;
		if (!emptyTraffic.hidden) emptyTraffic.textContent = hiddenInternalUiCount ? '관리 UI 외 요청이 없습니다.' : '선택 기간에 요청 로그가 없습니다.';
		document.querySelectorAll('[data-window]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.window) === state.minutes)));
		if (state.view !== '3d') { graphDirty = true; return; }
		if (command && sceneData) {
			const matching = state.selection ? selectionLogs() : [];
			const selectedIds = new Set(matching.map(record => sceneData.edgeId(record)));
			const related = new Set(matching.flatMap(record => [...data.pathIds(record), sceneData.edgeById.get(sceneData.edgeId(record))?.resultTo]));
			if (state.selection?.type === 'command') related.add(state.selection.id);
			graph?.update({ edges: sceneData.edges, selection: state.selection?.type === 'command' ? { type: 'node', id: state.selection.id } : state.selection, related, relatedEdges: selectedIds });
		} else graph?.update({ edges, selection: state.selection, ...sceneSelection() });
	}
	function selectScene(type, id) {
		if (state.layout === 'command') {
			if (type === 'edge' && !edges.some(edge => edge.id === id)) { const record = sceneData.edges.find(edge => edge.id === id)?.requests[0]; if (record) select('request', record.id); return; }
			if (type === 'node' && sceneData.nodeById.get(id)?.outcome) { select('command', id); return; }
		}
		select(type, id);
	}
	function renderInventory() {
		$('#snapshot-label').textContent = dateAt(loadedAt) + ' KST';
	}
	function select(type, id, remember = true) {
		if (remember && state.selection) state.history.push({ ...state.selection });
		state.selection = { type, id }; state.tab = 'overview'; state.logQuery = ''; state.logKind = 'all'; state.logSort = type === 'edge' ? 'priority' : 'time'; state.logLimit = 20; state.expanded.clear();
		$('#node-search').value = ''; $('#node-search').setAttribute('aria-expanded', 'false'); $('#search-results').hidden = true;
		renderScene(); renderPanel(true);
	}
	function setView(mode) {
		if (!exploreEnabled || !['3d', 'flow', 'clients', 'trace', 'command'].includes(mode)) return;
		const changed = state.view !== mode;
		const promptViewChanged = showsOnlyPrompts() !== showsOnlyPrompts(mode);
		state.view = mode;
		document.documentElement.classList.toggle('explore-page-scroll', mode !== '3d');
		$('#scene').hidden = mode !== '3d';
		$('#explore-root').hidden = mode === '3d';
		$('#view-tag').textContent = ({ '3d': '3D', flow: 'FLOW', clients: 'MAP', trace: 'TRACE', command: 'COMMAND' })[mode];
		document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-selected', String(button.dataset.view === mode)));
		if (hasLoadedLogs && promptViewChanged) applyLoadedLogs({ preservePanel: true });
		explorer?.setMode(mode);
		if (embedded && window.parent !== window && mode === '3d') window.parent.postMessage({ source: 'kiseway-topology', action: 'content-height', view: '3d' }, window.location.origin);
		else scheduleFrameHeight();
		if (changed) {
			$('#explore-root').scrollTop = 0;
			if (embedded && window.parent !== window) window.parent.postMessage({ source: 'kiseway-topology', action: 'view-changed', view: mode }, window.location.origin);
			else window.scrollTo(0, 0);
		}
		if (mode === '3d' && graphDirty && graph) { graph.setData(sceneData); graphDirty = false; renderScene(); if (graph.autoFit) graph.fitToView(); }
		renderPanel();
		if (mode === '3d') graph?.invalidate();
		else graph?.clearTraffic();
		if (changed) explorer?.clearTraffic();
		if (changed && (!hasLoadedLogs || Date.now() - loadedAt > trafficPollMs)) void pollVisible(mode);
	}
	function closeDetail() { state.selection = null; state.history = []; renderScene(); renderPanel(); }
	function searchNodes() {
		const query = $('#node-search').value.trim().toLocaleLowerCase(), popup = $('#search-results'); popup.hidden = !query; $('#node-search').setAttribute('aria-expanded', String(!!query)); if (!query) return;
		if ($('#source-status').dataset.state === 'connected' && rootIdPattern.test(query) && (truncated || !data.requestById.has(query)) && !attemptedRootLookups.has(query)) {
			attemptedRootLookups.add(query);
			void loadRootOnDemand(query).catch(error => notify(error.message || '요청별 로그 조회 실패'));
		}
		const matches = data.nodes.filter(node => [nodeIdentifier(node), node.name, node.path, D.kindNames[node.kind]].join(' ').toLocaleLowerCase().includes(query)).slice(0, 24);
		const requestMatches = exploreEnabled ? records.filter(record => [record.id, record.clientIdentity, record.requestPath].join(' ').toLocaleLowerCase().includes(query)).slice(0, 6) : [];
		popup.innerHTML = matches.length || requestMatches.length ? matches.map(node => '<button type="button" class="search-result" data-node="' + escape(node.id) + '"><span><strong>' + escape(nodeIdentifier(node)) + '</strong><small>' + escape(node.name) + '</small></span><span>' + D.kindNames[node.kind] + '</span></button>').join('') + requestMatches.map(record => '<button type="button" class="search-result" data-search-request="' + escape(record.id) + '"><span><strong>' + escape(record.id) + '</strong><small>' + escape(record.requestPath || '요청 로그') + '</small></span><span>요청</span></button>').join('') : empty('일치하는 시연용 로그 노드나 요청이 없습니다.');
	}
	function clearSearch() { $('#node-search').value = ''; $('#node-search').setAttribute('aria-expanded', 'false'); $('#search-results').hidden = true; }
	function toggleMenu(value) { $('#nav-drawer').hidden = !value; $('#menu-backdrop').hidden = !value; $('#menu-toggle').setAttribute('aria-expanded', String(value)); }
	function openRequestLog(id, view = 'root') {
		if (typeof id !== 'string') return;
		const requestId = id.trim();
		if (!requestId || requestId.length > 512) return;
		const targetView = view === 'log' || !data.requestById.get(requestId)?.isCorrelatedRoot ? 'log' : 'request';
		if (window.parent === window) {
			const destination = new URL('/llm/logs', window.location.origin);
			destination.searchParams.set(targetView, requestId);
			window.location.assign(destination.toString());
			return;
		}
		window.parent.postMessage({ source: 'kiseway-topology', action: 'open-request-log', requestId, view: targetView }, window.location.origin);
	}

	$('#time-options').innerHTML = D.windows.map(minutes => '<button type="button" class="time-option" data-window="' + minutes + '" aria-pressed="' + (minutes === state.minutes) + '">' + windowName(minutes) + '</button>').join('');
	document.querySelectorAll('[data-icon]').forEach(element => element.innerHTML = icon(element.dataset.icon));
	document.addEventListener('click', event => {
		const button = event.target.closest('button'); if (!button) return;
		if (button.dataset.window) { loadWindow(Number(button.dataset.window)); return; }
		if (button.dataset.view) { setView(button.dataset.view); return; }
		if (button.dataset.searchRequest) { explorer?.selectRequest(button.dataset.searchRequest); clearSearch(); return; }
		if (button.dataset.node) { if (button.classList.contains('graph-access')) selectScene('node', button.dataset.node); else if (state.view === '3d' || !explorer) select('node', button.dataset.node); else { explorer.selectNode(button.dataset.node); clearSearch(); } return; }
		if (button.dataset.edge) { if (button.classList.contains('graph-access')) selectScene('edge', button.dataset.edge); else select('edge', button.dataset.edge); return; }
		if (button.dataset.request) { openRequestLog(button.dataset.request); return; }
		if (button.dataset.httpLog) { openRequestLog(button.dataset.httpLog, 'log'); return; }
		if (button.hasAttribute('data-close-detail')) { closeDetail(); return; }
		if (button.hasAttribute('data-back')) { const previous = state.history.pop(); if (previous) select(previous.type, previous.id, false); else closeDetail(); return; }
		if (button.dataset.tab) { state.tab = button.dataset.tab; renderPanel(true); return; }
		if (button.dataset.expand) { state.expanded.has(button.dataset.expand) ? state.expanded.delete(button.dataset.expand) : state.expanded.add(button.dataset.expand); renderPanel(); return; }
		if (button.dataset.copy) { if (!navigator.clipboard) { notify('ID: ' + button.dataset.copy); return; } navigator.clipboard.writeText(button.dataset.copy).then(() => notify('ID를 복사했습니다.')).catch(() => notify('ID: ' + button.dataset.copy)); return; }
		if (button.id === 'refresh-logs') { loadWindow(state.minutes); return; }
		if (button.id === 'menu-toggle') { toggleMenu($('#nav-drawer').hidden); return; }
		if (button.id === 'menu-close' || button.id === 'menu-backdrop') { toggleMenu(false); return; }
		if (button.id === 'help-toggle') { const show = $('#help-popover').hidden; $('#help-popover').hidden = !show; button.setAttribute('aria-expanded', String(show)); return; }
		if (button.id === 'reset-view') { if (state.selection) closeDetail(); clearSearch(); graph?.reset(); return; }
	});
	$('#node-search').addEventListener('input', searchNodes);
	$('#menu-backdrop').addEventListener('click', () => toggleMenu(false));
	$('#node-search').addEventListener('keydown', event => { if (event.key === 'Enter') { const first = $('#search-results [data-node], #search-results [data-search-request]'); if (first) { event.preventDefault(); first.click(); } } if (event.key === 'ArrowDown') { event.preventDefault(); $('#search-results button')?.focus(); } });
	document.addEventListener('input', event => { if (event.target.id === 'log-search') { state.logQuery = event.target.value; state.logLimit = 20; renderLogList(); } });
	document.addEventListener('change', event => { if (event.target.id === 'log-kind') { state.logKind = event.target.value; state.logLimit = 20; renderLogList(); } if (event.target.id === 'log-sort') { state.logSort = event.target.value; renderLogList(); } });
	$('#include-internal-ui').addEventListener('change', event => {
		state.includeInternalUi = event.target.checked;
		if (hasLoadedLogs) applyLoadedLogs({ forceFit: true });
	});
	document.addEventListener('click', event => { if (event.target.closest('#logs-more')) { state.logLimit += 20; renderLogList(); } if (!event.target.closest('.search-wrap')) { $('#search-results').hidden = true; $('#node-search').setAttribute('aria-expanded', 'false'); } });
	$('#help-toggle').addEventListener('keydown', event => { if (event.key === 'Escape') { $('#help-popover').hidden = true; event.target.setAttribute('aria-expanded', 'false'); } });
	document.addEventListener('keydown', event => { if (event.key === 'Escape') { $('#search-results').hidden = true; $('#node-search').setAttribute('aria-expanded', 'false'); $('#help-popover').hidden = true; $('#help-toggle').setAttribute('aria-expanded', 'false'); toggleMenu(false); if (state.selection) closeDetail(); } if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { event.preventDefault(); $('#node-search').focus(); } });
	if (exploreEnabled) {
		$('#view-switch').hidden = false;
		explorer = window.KisewayTopologyExplore.create($('#explore-root'), {
			onMode: setView,
			onOpenDetail: (type, id) => {
				if (type !== 'request') return;
				openRequestLog(id);
			}
		});
		if (embedded) {
			window.addEventListener('resize', scheduleFrameHeight);
			if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleFrameHeight).observe(document.body);
			else new MutationObserver(scheduleFrameHeight).observe($('#explore-root'), { childList: true, subtree: true });
			document.fonts?.ready.then(scheduleFrameHeight);
		}
	}
	document.querySelectorAll('[data-layout]').forEach(button => button.addEventListener('click', () => {
		state.layout = button.dataset.layout; state.selection = null; graph?.clearTraffic();
		applyLoadedLogs({ forceFit: true });
	}));
	window.setInterval(() => pollVisible(state.view), trafficPollMs);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) { graph?.clearTraffic(); explorer?.clearTraffic(); }
		else void pollVisible(state.view);
	});
	loadWindow(state.minutes);
})();
