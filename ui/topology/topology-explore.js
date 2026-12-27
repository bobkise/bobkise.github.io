/* Log-backed 2D exploration views. No synthetic clients, traffic or stage timings. */
(function (root, factory) {
	'use strict';
	const api = factory();
	if (typeof module === 'object' && module.exports) module.exports = api;
	else root.KisewayTopologyExplore = api;
})(globalThis, function () {
	'use strict';
	const priority = { normal: 0, processed: 1, blocked: 2 };
	const statusText = { normal: '정상', processed: '가공·기타 오류', blocked: '차단' };
	const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
	const fmt = value => Number(value || 0).toLocaleString('ko-KR');
	const time = value => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(value);
	const worst = records => records.reduce((kind, record) => priority[record.kind] > priority[kind] ? record.kind : kind, 'normal');
	const counts = records => records.reduce((total, record) => { total.total++; total[record.kind]++; return total; }, { total: 0, normal: 0, processed: 0, blocked: 0 });
	const latestRecord = records => records.reduce((latest, record) => !latest || Number(record.at) > Number(latest.at) ? record : latest, null);
	const commandOutcomes = [
		{ id: 'blocked', label: '차단', icon: 'ShieldX' },
		{ id: 'policy', label: '정책 가공', icon: 'ScanEye' },
		{ id: 'error', label: '기타 오류', icon: 'CircleHelp' },
		{ id: 'normal', label: '정상 응답', icon: 'Check' },
		{ id: 'unknown', label: '결과 미기록', icon: 'Minus' }
	];
	const transformActions = new Set(['mask', 'redact', 'remove_field', 'removefield', 'remove', 'filter', 'rewrite_body', 'rewrite', 'replace']);
	const hasAllowDecision = record => (record.decisions || []).some(item => String(item.action || '').toLowerCase() === 'allow');
	const commandIcon = name => typeof window === 'undefined' ? '' : (window.KISEWAY_ICONS?.[name] || '');
	function commandKind(record) {
		if (record.kind === 'blocked') return 'blocked';
		const status = Number(record.httpStatus);
		if ((record.httpStatus !== null && record.httpStatus !== undefined && status >= 400) || record.error) return 'error';
		if (record.maskingApplied || (record.decisions || []).some(item => transformActions.has(String(item.action || '').toLowerCase())) || record.attributes?.['agw.policy.changes']) return 'policy';
		return record.httpStatus !== null && record.httpStatus !== undefined && status >= 200 && status < 400 ? 'normal' : 'unknown';
	}
	function buildCommand(records) {
		const sources = new Map();
		const outcomes = commandOutcomes.map(item => ({ ...item, requests: [] }));
		let httpCount = 0, policyCount = 0, allowCount = 0;
		for (const record of records) {
			const key = typeof record.keyName === 'string' ? record.keyName.trim() : '';
			const id = key ? 'key:' + key : '__missing__';
			if (!sources.has(id)) sources.set(id, { id, label: key || '가상키 미기록', requests: [] });
			sources.get(id).requests.push(record);
			outcomes.find(item => item.id === commandKind(record)).requests.push(record);
			httpCount += record.httpLogs?.length || 1;
			if (record.maskingApplied || (record.decisions || []).length || record.attributes?.['agw.policy.changes']) policyCount++;
			if (hasAllowDecision(record)) allowCount++;
		}
		return { sources: [...sources.values()].sort((a, b) => b.requests.length - a.requests.length || a.label.localeCompare(b.label)), outcomes, httpCount, policyCount, allowCount };
	}
	const commandSourcePageSize = 7;
	function visibleCommandSources(sources, page) {
		return sources.slice(page * commandSourcePageSize, (page + 1) * commandSourcePageSize);
	}
	function commandDetailPager(kind, label, page, pages) {
		if (pages <= 1) return '';
		return '<div class="cc-inspector-pager"><button type="button" data-command-inspector-page="' + kind + ':-1" aria-label="이전 ' + label + ' 페이지"' + (page === 0 ? ' disabled' : '') + '>이전</button><span>' + (page + 1) + ' / ' + pages + '</span><button type="button" data-command-inspector-page="' + kind + ':1" aria-label="다음 ' + label + ' 페이지"' + (page === pages - 1 ? ' disabled' : '') + '>다음</button></div>';
	}

	function buildFlow(data, records) {
		const clientEdges = data.aggregate(records);
		const providerPairs = new Map();
		let providerMissing = 0;
		for (const record of records) {
			const target = record.keyId || record.routeId;
			if (!target) continue;
			if (!record.providerName) { providerMissing++; continue; }
			const id = JSON.stringify([target, record.providerName]);
			if (!providerPairs.has(id)) providerPairs.set(id, { from: target, to: record.providerName, requests: [], kind: 'normal' });
			const pair = providerPairs.get(id);
			pair.requests.push(record);
			if (priority[record.kind] > priority[pair.kind]) pair.kind = record.kind;
		}
		return {
			clientEdges,
			providerEdges: [...providerPairs.values()].map(edge => ({ ...edge, counts: counts(edge.requests) })),
			providerMissing
		};
	}

	function buildClients(data, records) {
		const byClient = new Map();
		for (const record of records) {
			if (!record.clientId) continue;
			if (!byClient.has(record.clientId)) byClient.set(record.clientId, []);
			byClient.get(record.clientId).push(record);
		}
		return [...byClient].map(([id, requests]) => ({
			id,
			name: data.nodeById.get(id)?.name || '클라이언트',
			identity: data.nodeById.get(id)?.clientIdentity || id,
			kind: worst(requests),
			counts: counts(requests),
			requests,
			targets: [...new Set(requests.map(record => record.keyId || record.routeId).filter(Boolean))]
		})).sort((a, b) => a.id.localeCompare(b.id));
	}

	function traceStages(record) {
		if (!record) return [];
		const target = record.keyName || record.requestPath || record.routePath || record.routeName;
		const policyDetail = record.decisions.length ? record.decisions.length + '건'
			: record.maskingApplied ? '마스킹 적용 · 정책 출처 미기록' : '결정 기록 없음';
		return [
			{ name: '요청 기록', state: '관측', detail: record.clientIdentity || 'client_id 미기록', note: 'Gateway 요청 로그가 기록됐습니다.' },
			{ name: 'Gateway HTTP 호출', state: '관측', detail: (record.httpLogs?.length || 1) + '건', note: '동일 최상위 요청에 명시적으로 연결된 원본 HTTP 로그 수입니다. 파일 검사 단계는 통합 요청 화면에서 확인합니다.' },
			{ name: '접근 대상', state: target ? '관측' : '기록 없음', detail: target || '키·경로 미기록', note: '로그에 남은 가상키 또는 개방 경로입니다.' },
			{ name: '정책 결정', state: record.decisions.length || record.maskingApplied ? '관측' : '기록 없음', detail: policyDetail, note: '기록된 Gateway 정책 결정과 적용된 마스킹을 표시합니다.' },
			{ name: '제공자 정보', state: record.providerName ? '관측' : '기록 없음', detail: record.providerName || '제공자 미기록', note: '모델 제공자 메타데이터이며 실제 외부 송신 증거는 아닙니다.' },
			{ name: 'HTTP 결과', state: record.httpStatus !== null ? '관측' : '기록 없음', detail: record.httpStatus !== null ? 'HTTP ' + record.httpStatus : '상태 미기록', note: '전체 요청의 Gateway 로그 결과입니다.' },
			{ name: '클라이언트 전달', state: '미확인', detail: '별도 관측 없음', note: '이 로그로 클라이언트 수신 여부를 확정할 수 없습니다.' }
		];
	}

	function groupedRows(items, max, otherId, label) {
		const ordered = [...items].sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
		const top = ordered.slice(0, max);
		const rest = ordered.slice(max);
		if (rest.length) top.push({ id: otherId, label: label + ' ' + rest.length + '개', count: rest.reduce((sum, item) => sum + item.count, 0), others: rest.map(item => item.id) });
		return top;
	}

	function pageControls(kind, page, total, size) {
		const pages = Math.max(1, Math.ceil(total / size)), start = total ? page * size + 1 : 0, end = Math.min(total, (page + 1) * size);
		if (pages < 2) return '';
		return '<nav class="explore-pager" aria-label="' + esc(kind) + ' 페이지"><button type="button" data-page-kind="' + esc(kind) + '" data-page-delta="-1"' + (page === 0 ? ' disabled' : '') + '>이전</button><span>' + fmt(start) + '–' + fmt(end) + ' / ' + fmt(total) + ' · ' + fmt(page + 1) + ' / ' + fmt(pages) + '</span><button type="button" data-page-kind="' + esc(kind) + '" data-page-delta="1"' + (page + 1 >= pages ? ' disabled' : '') + '>다음</button></nav>';
	}

	function nodeLabel(data, id) {
		if (id === 'G-001') return 'client_id 미기록';
		const node = data.nodeById.get(id);
		return node?.kind === 'client' ? node.clientIdentity : node?.kind === 'request' ? node.requestId : node?.kind === 'route' ? node.path : node?.name || id;
	}

	class Explorer {
		constructor(element, callbacks) {
			this.element = element;
			this.callbacks = callbacks;
			this.mode = '3d';
			this.data = null;
			this.records = [];
			this.minutes = 10;
			this.truncated = false;
			this.correlationAvailable = false;
			this.correlationTruncated = false;
			this.selectedFlow = null;
			this.selectedCommand = null;
			this.commandSourcePage = 0;
			this.commandUserPage = 0;
			this.commandClientPage = 0;
			this.commandRequestPage = 0;
			this.connection = 'loading';
			this.loadedAt = null;
			this.selectedClient = null;
			this.selectedRequest = null;
			this.selectedStage = 0;
			this.clientFilter = 'all';
			this.flowPage = 0;
			this.clientRequestPage = 0;
			this.clientRequestQuery = '';
			this.tracePage = 0;
			this.traceQuery = '';
			this.trafficMotion = new window.KisewayTrafficMotion.TrafficMotion({ linger: 3400 });
			this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
			this.motionPreference.addEventListener('change', () => { if (this.motionPreference.matches) this.clearTraffic(); });
			this.trafficFrame = 0;
			this.element.addEventListener('click', event => this.click(event));
			this.element.addEventListener('keydown', event => {
				if (event.key !== 'Enter') return;
				const selector = event.target.matches('[data-client-request-search]') ? '[data-apply-client-request-search]' : event.target.matches('[data-trace-search]') ? '[data-apply-trace-search]' : null;
				if (!selector) return;
				event.preventDefault();
				this.element.querySelector(selector)?.click();
			});
			window.addEventListener('resize', () => { if (this.mode === 'flow') this.wireFlow(); else if (this.mode === 'command') this.wireCommand(); });
		}
		setData(data, records, options = {}) {
			const snapshotKey = JSON.stringify([records, options.minutes, options.truncated, options.correlationAvailable, options.correlationTruncated]);
			const unchanged = options.preserveState && snapshotKey === this.snapshotKey;
			this.snapshotKey = snapshotKey;
			this.data = data;
			this.records = records;
			this.minutes = options.minutes || 10;
			this.truncated = !!options.truncated;
			this.correlationAvailable = !!options.correlationAvailable;
			this.correlationTruncated = !!options.correlationTruncated;
			this.loadedAt = options.loadedAt || null;
			if (!options.preserveState) { this.flowPage = 0; this.clientRequestPage = 0; this.tracePage = 0; }
			if (!records.some(record => record.id === this.selectedRequest)) this.selectedRequest = null;
			if (!records.some(record => record.clientId === this.selectedClient)) this.selectedClient = null;
			if (unchanged) {
				const timestamp = this.element.querySelector('.cc-live > span');
				if (timestamp && this.loadedAt) timestamp.textContent = '조회 기준 ' + time(this.loadedAt) + ' KST';
				return;
			}
			this.render();
		}
		setMode(mode) { this.mode = mode; this.render(); }
		showTraffic(records) {
			if (this.motionPreference.matches || this.mode === '3d') return;
			this.trafficMotion.enqueue(records.map(record => ({ ...record, lane: JSON.stringify([record.sourceId, record.keyId || record.routeId, commandKind(record)]) })), performance.now());
			this.scheduleTraffic();
		}
		scheduleTraffic() {
			if (this.trafficFrame || !this.trafficMotion.busy || this.motionPreference.matches) return;
			this.trafficFrame = requestAnimationFrame(now => { this.trafficFrame = 0; this.paintTraffic(now); });
		}
		clearTraffic() {
			if (this.trafficFrame) cancelAnimationFrame(this.trafficFrame);
			this.trafficFrame = 0; this.trafficMotion.clear();
			this.element.querySelectorAll('.live-request-marker').forEach(node => node.remove());
			this.element.querySelectorAll('.live-arrival').forEach(node => node.classList.remove('live-arrival'));
		}
		paintTraffic(now) {
			if (document.hidden || this.connection !== 'connected' || this.motionPreference.matches) { this.clearTraffic(); return; }
			const active = this.trafficMotion.tick(now);
			this.element.querySelectorAll('.live-request-marker').forEach(node => node.remove());
			this.element.querySelectorAll('.live-arrival').forEach(node => node.classList.remove('live-arrival'));
			for (const record of active) {
				const progress = Math.min(1, (now - record.start) / 3400), eased = progress * progress * (3 - 2 * progress);
				let paths = [];
				if (this.mode === 'command') {
					const source = record.keyName?.trim() ? 'key:' + record.keyName.trim() : '__missing__', outcome = commandKind(record);
					const all = [...this.element.querySelectorAll('.cc-wire[data-live-key]')];
					paths = [all.find(node => node.dataset.liveKey === 'source:' + source), all.find(node => node.dataset.liveKey === 'outcome:' + outcome)].filter(Boolean);
				} else if (this.mode === 'flow') {
					const all = [...this.element.querySelectorAll('.explore-flow-wires path[data-flow-from]')];
					const first = all.find(node => node.dataset.flowFrom === 'client:' + record.sourceId && node.dataset.flowTargets?.split('\n').includes(record.keyId || record.routeId));
					if (first) paths = [first];
				} else {
					this.element.querySelectorAll('[data-client-id],[data-explore-request]').forEach(node => {
						if ((record.clientId && node.dataset.clientId === record.clientId) || node.dataset.exploreRequest === record.id) node.classList.add('live-arrival');
					});
				}
				if (!paths.length) continue;
				const lengths = paths.map(node => node.getTotalLength()), total = lengths.reduce((a, b) => a + b, 0);
				let distance = eased * total, index = 0;
				while (index < paths.length - 1 && distance > lengths[index]) distance -= lengths[index++];
				const point = paths[index].getPointAtLength(distance), marker = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
				marker.setAttribute('cx', point.x); marker.setAttribute('cy', point.y); marker.setAttribute('r', this.mode === 'command' ? 3.4 : 3);
				marker.setAttribute('class', 'live-request-marker ' + record.kind); marker.dataset.requestId = record.id;
				paths[index].ownerSVGElement.append(marker);
			}
			this.scheduleTraffic();
		}
		resetCommandInspectorPages() { this.commandUserPage = 0; this.commandClientPage = 0; this.commandRequestPage = 0; }
		setConnection(status) {
			this.connection = status;
			const page = this.element.querySelector('.cc-page');
			if (page) page.dataset.connection = status;
			const live = this.element.querySelector('.cc-live');
			if (live) {
				live.dataset.state = status;
				const label = live.querySelector('b');
				if (label) label.textContent = status === 'connected' ? ('2초 자동 조회') : status === 'loading' ? '로그 조회 중' : '로그 연결 오류';
			}
		}
		selectNode(id) {
			if (!this.data) return;
			const node = this.data.nodeById.get(id);
			if (!node) return;
			if (node.kind === 'client') { this.selectedClient = id; this.callbacks.onMode('clients'); }
			else { this.selectedFlow = (node.kind === 'key' || node.kind === 'route' ? 'target:' : 'client:') + id; this.callbacks.onMode('flow'); }
		}
		selectRequest(id) {
			this.selectedRequest = id;
			this.selectedStage = 0;
			const record = this.records.find(item => item.id === id);
			const query = this.traceQuery.toLocaleLowerCase();
			const searchable = record ? [record.id, record.clientIdentity, record.requestPath, record.keyName, record.routePath, record.routeName, record.providerName, record.requestModel].join(' ').toLocaleLowerCase() : '';
			if (query && !searchable.includes(query)) this.traceQuery = '';
			const matching = this.records.filter(item => {
				const value = [item.id, item.clientIdentity, item.requestPath, item.keyName, item.routePath, item.routeName, item.providerName, item.requestModel].join(' ').toLocaleLowerCase();
				return !this.traceQuery || value.includes(this.traceQuery.toLocaleLowerCase());
			});
			const index = matching.findIndex(item => item.id === id);
			if (index >= 0) this.tracePage = Math.floor(index / 40);
			this.callbacks.onMode('trace');
		}
		click(event) {
			const button = event.target.closest('button');
			if (!button || !this.element.contains(button)) return;
			event.stopPropagation();
			if (button.dataset.commandSourcePage !== undefined) { this.commandSourcePage = Math.max(0, this.commandSourcePage + Number(button.dataset.commandSourcePage)); this.selectedCommand = null; this.resetCommandInspectorPages(); this.render(); }
			else if (button.dataset.commandInspectorPage !== undefined) {
				const [kind, delta] = button.dataset.commandInspectorPage.split(':');
				const prop = { users: 'commandUserPage', clients: 'commandClientPage', requests: 'commandRequestPage' }[kind];
				if (prop && ['-1', '1'].includes(delta)) { this[prop] = Math.max(0, this[prop] + Number(delta)); this.render(); }
			}
			else if (button.dataset.commandSource !== undefined) { const key = 'source:' + button.dataset.commandSource; this.selectedCommand = this.selectedCommand === key ? null : key; this.resetCommandInspectorPages(); this.render(); }
			else if (button.dataset.commandOutcome !== undefined) { const key = 'outcome:' + button.dataset.commandOutcome; this.selectedCommand = this.selectedCommand === key ? null : key; this.resetCommandInspectorPages(); this.render(); }
			else if (button.dataset.flowKey) { this.selectedFlow = button.dataset.flowKey === this.selectedFlow ? null : button.dataset.flowKey; this.render(); }
			else if (button.dataset.pageKind) {
				const prop = { flow: 'flowPage', 'client-requests': 'clientRequestPage', trace: 'tracePage' }[button.dataset.pageKind];
				if (prop) {
					this[prop] = Math.max(0, this[prop] + Number(button.dataset.pageDelta));
					if (button.dataset.pageKind === 'trace') {
						const query = this.traceQuery.toLocaleLowerCase();
						const matching = this.records.filter(item => !query || [item.id, item.clientIdentity, item.requestPath, item.keyName, item.routePath, item.routeName, item.providerName, item.requestModel].join(' ').toLocaleLowerCase().includes(query));
						this.selectedRequest = matching[this.tracePage * 40]?.id || matching[0]?.id || null;
					}
					this.selectedFlow = button.dataset.pageKind === 'flow' ? null : this.selectedFlow;
					this.render();
				}
			}
			else if (button.dataset.applyClientRequestSearch !== undefined) { this.clientRequestQuery = this.element.querySelector('[data-client-request-search]')?.value.trim() || ''; this.clientRequestPage = 0; this.render(); }
			else if (button.dataset.applyTraceSearch !== undefined) { this.traceQuery = this.element.querySelector('[data-trace-search]')?.value.trim() || ''; this.tracePage = 0; this.selectedStage = 0; this.render(); }
			else if (button.dataset.clientId) { this.selectedClient = button.dataset.clientId; this.render(); }
			else if (button.dataset.clientFilter) { this.clientFilter = button.dataset.clientFilter; this.render(); }
			else if (button.dataset.exploreRequest) this.selectRequest(button.dataset.exploreRequest);
			else if (button.dataset.traceStep !== undefined) { this.selectedStage = Number(button.dataset.traceStep); this.render(); }
			else if (button.dataset.openDetail) this.callbacks.onOpenDetail(button.dataset.openDetail, button.dataset.detailId);
		}
		metric(label, value, note, kind = '') { return '<div class="explore-metric ' + kind + '"><span>' + esc(label) + '</span><strong>' + fmt(value) + '</strong><small>' + esc(note) + '</small></div>'; }
		shell(title, subtitle, body) {
			const totals = counts(this.records), clients = new Set(this.records.map(record => record.clientId).filter(Boolean)).size, requestsWithoutClientId = this.records.filter(record => !record.clientId).length;
			const unlinked = this.data.unlinkedCount(this.records);
			return '<div class="explore-page"><div class="explore-heading"><div><span class="explore-kicker">NETWORK / LIVE REQUEST LOGS</span><h2>' + esc(title) + '</h2><p>' + esc(subtitle) + '</p></div><span class="explore-range">최근 ' + (this.minutes < 60 ? this.minutes + '분' : this.minutes / 60 + '시간') + '</span></div>' + (this.truncated ? '<div class="explore-alert">요청 로그 조회 상한 10,000건에 도달했습니다. 이 화면의 집계는 조회된 로그 범위입니다.</div>' : '') + '<div class="explore-metrics">' + this.metric('요청 로그', totals.total, '선택 기간') + this.metric('관측 client_id', clients, '시연용 ID가 기록된 클라이언트') + this.metric('client_id 미기록', requestsWithoutClientId, '개별 요청 ID로 탐색') + this.metric('연결 조합', this.data.aggregate(this.records).length, 'ID·요청 출처 ↔ 키·경로') + this.metric('차단·가공·오류', totals.blocked + totals.processed, '차단 ' + totals.blocked + ' · 가공·오류 ' + totals.processed, 'policy') + '</div>' + (unlinked ? '<div class="explore-coverage">대상(가상키·경로) 미기록 ' + fmt(unlinked) + '건은 연결 선에 포함되지 않습니다. 요청 기록 추적에서 개별 로그를 확인할 수 있습니다.</div>' : '') + body + '</div>';
		}
		empty(message) { return '<div class="explore-empty">' + esc(message) + '</div>'; }
		requestList(records, limit = 5) {
			return records.slice(0, limit).map(record => '<button type="button" class="explore-request-link" data-explore-request="' + esc(record.id) + '"><span class="explore-status ' + record.kind + '"></span><strong>' + esc(record.id) + '</strong><span>' + esc(record.clientIdentity || 'client_id 미기록') + ' · ' + esc(record.keyName || record.routePath || '대상 미기록') + '</span><time>' + time(record.at) + '</time></button>').join('') || this.empty('선택 기간에 관련 요청이 없습니다.');
		}
		flowRows(edges, side) {
			const aggregate = new Map();
			for (const edge of edges) {
				const id = side === 'from' ? edge.from : edge.to;
				aggregate.set(id, (aggregate.get(id) || 0) + edge.counts.total);
			}
			return [...aggregate].map(([id, count]) => ({ id, label: nodeLabel(this.data, id), count }));
		}
		flowBox(row, column) {
			const key = column + ':' + row.id;
			const node = this.data.nodeById.get(row.id), sourceHint = node?.kind === 'request' ? 'HTTP 요청 ID · client_id 미기록' : row.others ? '나머지 관측 항목' : column === 'provider' ? '로그 제공자 메타데이터' : column === 'target' ? '가상키 / 개방 경로' : '기록된 client_id';
			return '<button type="button" class="explore-flow-box ' + column + (this.selectedFlow === key ? ' selected' : '') + '" data-flow-key="' + esc(key) + '" title="' + esc(row.label) + '"><span class="flow-box-mark"></span><span class="flow-box-text"><strong>' + esc(row.label) + '</strong><small>' + sourceHint + '</small></span><b>' + fmt(row.count) + '</b></button>';
		}
		flowInspector(flow, clientRows, targetRows, providerRows) {
			if (!this.selectedFlow) return '<div class="explore-inspector"><span class="explore-kicker">INSPECTOR</span><h3>연결 관계를 선택하세요</h3><p>선택한 노드와 관련된 연결만 강조하고 근거 요청을 확인할 수 있습니다.</p><div class="explore-note">제공자 열은 로그의 제공자 메타데이터입니다. 실제 외부 송신 완료를 뜻하지 않습니다.</div></div>';
			const [column, ...rest] = this.selectedFlow.split(':');
			const id = rest.join(':');
			const rows = column === 'client' ? clientRows : column === 'target' ? targetRows : providerRows;
			const row = rows.find(item => item.id === id);
			const ids = row?.others || [id];
			const edges = column === 'provider' ? flow.providerEdges : flow.clientEdges;
			const related = column === 'client' ? this.records.filter(record => ids.includes(record.sourceId || (record.clientId || 'G-001'))) : edges.filter(edge => ids.includes(edge.to)).flatMap(edge => edge.requests);
			const result = counts(related);
			const label = row?.label || id;
			const recent = latestRecord(related);
			const requestDetail = recent ? '<button type="button" class="explore-outline-action" data-open-detail="request" data-detail-id="' + esc(recent.id) + '">요청 로그 상세 보기 →</button>' : '';
			return '<div class="explore-inspector"><span class="explore-kicker">INSPECTOR / ' + esc(column.toUpperCase()) + '</span><h3>' + esc(label) + '</h3><p>조회 범위에서 이 항목과 연결된 요청입니다.</p><div class="explore-inspector-stats"><div><b>' + fmt(result.total) + '</b><span>요청</span></div><div><b>' + fmt(result.blocked) + '</b><span>차단</span></div><div><b>' + fmt(result.processed) + '</b><span>가공·오류</span></div></div><h4>최근 요청</h4>' + this.requestList(related) + requestDetail + '<div class="explore-note">버튼은 위 목록에서 가장 최근에 기록된 요청의 로그 상세를 엽니다. 요청 목록을 선택하면 해당 요청을 Trace에서 볼 수 있습니다.</div></div>';
		}
		renderFlow() {
			const flow = buildFlow(this.data, this.records);
			const sourceCounts = new Map();
			for (const record of this.records) { const id = record.sourceId || record.clientId || 'G-001'; sourceCounts.set(id, (sourceCounts.get(id) || 0) + 1); }
			const allClientRows = [...sourceCounts].map(([id, count]) => ({ id, label: nodeLabel(this.data, id), count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
			const sourcePageSize = 12, sourcePages = Math.max(1, Math.ceil(allClientRows.length / sourcePageSize));
			this.flowPage = Math.min(this.flowPage, sourcePages - 1);
			const clientRows = allClientRows.slice(this.flowPage * sourcePageSize, (this.flowPage + 1) * sourcePageSize);
			const targetRows = groupedRows(this.flowRows(flow.clientEdges, 'to'), 7, '__other_targets__', '그 외 대상');
			const providerRows = groupedRows(this.flowRows(flow.providerEdges, 'to'), 6, '__other_providers__', '그 외 제공자');
			if (!allClientRows.length && !flow.clientEdges.length) return this.shell('요청 흐름 시각화', '시연용 요청 로그의 각 출처와 기록된 진입 대상 관계를 탐색합니다.', this.empty('선택 기간에 요청 로그가 없습니다.'));
			const sourceCount = allClientRows.length, sourcePager = pageControls('flow', this.flowPage, sourceCount, sourcePageSize);
			const network = '<section class="explore-card explore-flow-main"><div class="explore-card-heading"><div><span class="explore-kicker">CONNECTION FLOW</span><h3>요청 출처 → 진입 대상 → 제공자 기록</h3></div><span>' + fmt(flow.clientEdges.length) + '개 관측 연결</span></div><div class="explore-flow-network"><svg class="explore-flow-wires" aria-hidden="true"></svg><div class="explore-flow-grid"><div class="explore-flow-column"><h4>클라이언트 / 개별 요청 <small>' + fmt(sourceCount) + '개</small></h4>' + clientRows.map(row => this.flowBox(row, 'client')).join('') + sourcePager + '</div><div class="explore-flow-column"><h4>Virtual Keys / Routes <small>' + targetRows.length + '개</small></h4>' + (targetRows.length ? targetRows.map(row => this.flowBox(row, 'target')).join('') : '<div class="explore-flow-unknown">대상 정보 미기록</div>') + '</div><div class="explore-flow-column"><h4>Providers <small>기록된 값만</small></h4>' + (providerRows.length ? providerRows.map(row => this.flowBox(row, 'provider')).join('') : '<div class="explore-flow-unknown">제공자 정보 미기록</div>') + '</div></div></div><div class="explore-card-foot">출처가 client_id이면 ID별 요청 수로 묶고, 없으면 로그 ID별로 표시합니다. 선 굵기는 기록된 요청 수이며, 대상 미기록 요청도 출처 목록에 표시합니다. 제공자 미기록 요청 ' + fmt(flow.providerMissing) + '건</div></section>';
			this.flowWires = { flow, clientRows, targetRows, providerRows };
			return this.shell('요청 흐름 시각화', '인증·라우팅 관계와 로그에 기록된 제공자 정보를 함께 살펴봅니다.', '<div class="explore-two-column">' + network + this.flowInspector(flow, clientRows, targetRows, providerRows) + '</div>');
		}
		wireFlow() {
			if (this.mode !== 'flow' || !this.flowWires) return;
			const field = this.element.querySelector('.explore-flow-network');
			const svg = this.element.querySelector('.explore-flow-wires');
			if (!field || !svg) return;
			const rect = field.getBoundingClientRect();
			if (!rect.width || !rect.height) return;
			const boxes = new Map([...field.querySelectorAll('[data-flow-key]')].map(box => [box.dataset.flowKey, box.getBoundingClientRect()]));
			const rows = this.flowWires;
			const group = (list, id) => list.find(row => row.id === id || row.others?.includes(id))?.id;
			const paths = new Map();
			const add = (from, to, edge) => {
				if (!from || !to) return;
				const key = JSON.stringify([from, to]);
				if (!paths.has(key)) paths.set(key, { from, to, count: 0, kind: 'normal' });
				const path = paths.get(key); path.count += edge.counts.total;
				if (priority[edge.kind] > priority[path.kind]) path.kind = edge.kind;
			};
			rows.flow.clientEdges.forEach(edge => add('client:' + group(rows.clientRows, edge.from), 'target:' + group(rows.targetRows, edge.to), edge));
			rows.flow.providerEdges.forEach(edge => add('target:' + group(rows.targetRows, edge.from), 'provider:' + group(rows.providerRows, edge.to), edge));
			svg.setAttribute('viewBox', '0 0 ' + rect.width + ' ' + rect.height);
			svg.innerHTML = [...paths.values()].map(path => {
				const from = boxes.get(path.from), to = boxes.get(path.to);
				if (!from || !to) return '';
				const x1 = from.right - rect.left, y1 = from.top + from.height / 2 - rect.top, x2 = to.left - rect.left, y2 = to.top + to.height / 2 - rect.top;
				const c = Math.max(25, (x2 - x1) * .44);
				const dim = this.selectedFlow && this.selectedFlow !== path.from && this.selectedFlow !== path.to;
				return '<path data-flow-from="' + esc(path.from) + '" data-flow-targets="' + esc([rows.targetRows.find(row => 'target:' + row.id === path.to)?.id, ...(rows.targetRows.find(row => 'target:' + row.id === path.to)?.others || [])].filter(Boolean).join('\n')) + '" class="' + path.kind + (dim ? ' dimmed' : '') + '" d="M' + x1 + ',' + y1 + ' C' + (x1 + c) + ',' + y1 + ' ' + (x2 - c) + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke-width="' + Math.min(6, 1.2 + Math.log2(path.count + 1)) + '"></path>';
			}).join('');
		}
		renderClients() {
			const clients = buildClients(this.data, this.records);
			const missingRequests = this.records.filter(record => !record.clientId && record.id);
			const requestQuery = this.clientRequestQuery.toLocaleLowerCase();
			const matchingRequests = missingRequests.filter(record => !requestQuery || [record.id, record.requestPath, record.method, record.keyName, record.routePath, record.routeName].join(' ').toLocaleLowerCase().includes(requestQuery));
			const requestPageSize = 24, requestPages = Math.max(1, Math.ceil(matchingRequests.length / requestPageSize));
			this.clientRequestPage = Math.min(this.clientRequestPage, requestPages - 1);
			const visibleRequests = matchingRequests.slice(this.clientRequestPage * requestPageSize, (this.clientRequestPage + 1) * requestPageSize);
			const kinds = { normal: 0, processed: 0, blocked: 0 };
			clients.forEach(client => kinds[client.kind]++);
			if (!clients.some(client => client.id === this.selectedClient)) this.selectedClient = clients[0]?.id || null;
			const selected = clients.find(client => client.id === this.selectedClient);
			const buttons = [['all', '전체 ' + clients.length], ['normal', '정상 ' + kinds.normal], ['processed', '가공·오류 ' + kinds.processed], ['blocked', '차단 ' + kinds.blocked]].map(([key, label]) => '<button type="button" data-client-filter="' + key + '" aria-pressed="' + (this.clientFilter === key) + '">' + esc(label) + '</button>').join('');
			const clientTiles = clients.length ? clients.map(client => '<button type="button" class="explore-client-tile ' + client.kind + (this.selectedClient === client.id ? ' selected' : '') + (this.clientFilter !== 'all' && this.clientFilter !== client.kind ? ' dimmed' : '') + '" data-client-id="' + esc(client.id) + '" title="' + esc(client.identity + ' · ' + statusText[client.kind] + ' · ' + client.counts.total + '건') + '" aria-label="' + esc(client.identity + ', ' + statusText[client.kind] + ', ' + client.counts.total + '건') + '"></button>').join('') : this.empty('선택 기간에 기록된 client_id가 없습니다. 아래 요청 목록에서 각 요청을 확인할 수 있습니다.');
			const requestSearch = '<div class="explore-request-search"><input type="search" data-client-request-search value="' + esc(this.clientRequestQuery) + '" aria-label="client_id 미기록 요청 검색" placeholder="요청 ID · 경로 검색"><button type="button" data-apply-client-request-search>검색</button><span>' + fmt(matchingRequests.length) + ' / ' + fmt(missingRequests.length) + '건</span></div>';
			const requestItems = visibleRequests.length ? this.requestList(visibleRequests, requestPageSize) : this.empty(missingRequests.length ? '검색 결과가 없습니다.' : 'client_id 미기록 요청이 없습니다.');
			const requestSection = '<section class="explore-client-requests"><div class="explore-card-heading"><div><span class="explore-kicker">INDIVIDUAL REQUESTS</span><h3>client_id 미기록 요청 ' + fmt(missingRequests.length) + '건</h3></div><span>요청 ID별 표시</span></div>' + requestSearch + '<div class="explore-client-request-items">' + requestItems + '</div>' + pageControls('client-requests', this.clientRequestPage, matchingRequests.length, requestPageSize) + '</section>';
			const grid = '<section class="explore-card explore-client-main"><div class="explore-card-heading"><div><span class="explore-kicker">CLIENT INVENTORY / OBSERVED</span><h3>조회 범위의 클라이언트 ' + fmt(clients.length) + '개</h3></div><span>등록 목록이 아닌 시연용 관측값</span></div><div class="explore-client-filters">' + buttons + '</div><div class="explore-client-grid" aria-label="관측 클라이언트 타일">' + clientTiles + '</div>' + requestSection + '<div class="explore-card-foot">client_id가 있는 로그는 ID별 클라이언트로 묶고, 없는 로그는 가짜 클라이언트를 만들지 않고 고유 요청 ID로 나열합니다.</div></section>';
			const selectedRecent = selected ? latestRecord(selected.requests) : null;
			const inspector = selected ? '<div class="explore-inspector"><span class="explore-kicker">CLIENT INSPECTOR</span><h3>' + esc(selected.identity) + '</h3><p>' + esc(selected.name) + ' · 대표 상태 ' + esc(statusText[selected.kind]) + '</p><div class="explore-inspector-stats"><div><b>' + fmt(selected.counts.total) + '</b><span>요청</span></div><div><b>' + fmt(selected.counts.blocked) + '</b><span>차단</span></div><div><b>' + fmt(selected.counts.processed) + '</b><span>가공·오류</span></div></div><h4>접근 대상 ' + fmt(selected.targets.length) + '개</h4><div class="explore-target-list">' + (selected.targets.map(id => '<span>' + esc(nodeLabel(this.data, id)) + '</span>').join('') || this.empty('대상 기록 없음')) + '</div><h4>최근 요청</h4>' + this.requestList(selected.requests) + (selectedRecent ? '<button type="button" class="explore-outline-action" data-open-detail="request" data-detail-id="' + esc(selectedRecent.id) + '">최근 요청 로그 상세 보기 →</button>' : '') + '</div>' : '<div class="explore-inspector"><span class="explore-kicker">CLIENT INSPECTOR</span><h3>관측된 client_id가 없습니다</h3><p>개별 요청은 왼쪽 목록에서 선택하면 Trace에서 전체 기록을 확인할 수 있습니다.</p></div>';
			return this.shell('클라이언트 상태 맵', '로그에 등장한 개별 클라이언트를 상태별로 탐색합니다.', '<div class="explore-two-column">' + grid + inspector + '</div>');
		}
		decisionRows(record) {
			if (!record.decisions.length && record.maskingApplied) return this.empty('마스킹 적용 · 정책 출처 미기록');
			return record.decisions.map(decision => {
				const sources = Array.isArray(decision.sources) ? decision.sources : [];
				const origin = sources.map(source => [source.pack_id, source.policy_id, source.function_id].filter(Boolean).join(' · ')).filter(Boolean).join(', ');
				return '<div class="explore-decision"><strong>' + esc(decision.action || '정책 결정') + '</strong><span>' + esc(decision.direction || '방향 미기록') + '</span><small>' + esc(origin || '출처 미기록') + '</small></div>';
			}).join('') || this.empty('기록된 정책 결정이 없습니다.');
		}
		commandRequestList(records, limit = 6) {
			return records.slice(0, limit).map(record => {
				const kind = commandKind(record), label = commandOutcomes.find(item => item.id === kind).label;
				const start = '<button type="button" class="explore-request-link" data-explore-request="' + esc(record.id) + '">';
				const details = [record.userIdentity, record.clientIdentity, label].filter(Boolean).join(' · ');
				return start + '<span class="cc-status-dot ' + kind + '"></span><strong>' + esc(record.id) + '</strong><span>' + esc(details) + '</span><time>' + time(record.at) + '</time></button>';
			}).join('') || this.empty('선택 기간에 관련 요청이 없습니다.');
		}
		commandInspector(summary, sources) {
			const [type, ...parts] = (this.selectedCommand || '').split(':');
			const id = parts.join(':');
			const item = type === 'source' ? sources.find(row => row.id === id) : type === 'outcome' ? summary.outcomes.find(row => row.id === id) : null;
			if (!item) return '<aside class="explore-inspector cc-inspector cc-inspector-empty"><div class="cc-inspector-icon">' + commandIcon('MousePointer2') + '</div><h3>가상키 또는 결과를 선택하세요</h3></aside>';
			const related = item.requests.slice().sort((a, b) => b.at - a.at), grouped = buildCommand(related);
			const count = name => grouped.outcomes.find(row => row.id === name).requests.length;
			const decisions = related.filter(record => record.decisions?.length || record.maskingApplied).slice(0, 3);
			const evidence = (field, kind, label, prop) => {
				const values = [...new Set(related.map(record => record[field]).filter(Boolean))];
				if (!values.length) return '';
				const pages = Math.max(1, Math.ceil(values.length / 8));
				this[prop] = Math.min(this[prop], pages - 1);
				return '<h4>' + label + '</h4><div class="explore-target-list">' + values.slice(this[prop] * 8, (this[prop] + 1) * 8).map(value => '<span>' + esc(value) + '</span>').join('') + '</div>' + commandDetailPager(kind, label, this[prop], pages);
			};
			const sourceEvidence = type === 'source' ? evidence('userIdentity', 'users', '사용자', 'commandUserPage') + evidence('clientIdentity', 'clients', '클라이언트', 'commandClientPage') : '';
			const requestPages = Math.max(1, Math.ceil(related.length / 6));
			this.commandRequestPage = Math.min(this.commandRequestPage, requestPages - 1);
			const visibleRequests = related.slice(this.commandRequestPage * 6, (this.commandRequestPage + 1) * 6);
			const inspectorIcon = type === 'source' ? 'KeyRound' : commandOutcomes.find(outcome => outcome.id === id)?.icon || 'Network';
			const policyDetails = decisions.length ? '<h4>정책 결정</h4>' + decisions.map(record => this.decisionRows(record)).join('') : '';
			return '<aside class="explore-inspector cc-inspector cc-inspector-selected" data-inspector-key="' + esc(this.selectedCommand) + '"><div class="cc-inspector-heading"><span class="cc-inspector-avatar">' + commandIcon(inspectorIcon) + '</span><h3>' + esc(item.label) + '</h3></div><div class="explore-inspector-stats"><div><b>' + fmt(related.length) + '</b><span>요청</span></div><div><b>' + fmt(count('blocked')) + '</b><span>차단</span></div><div><b>' + fmt(grouped.policyCount) + '</b><span>정책 기록</span></div></div>' + sourceEvidence + policyDetails + '<h4>최근 요청</h4>' + this.commandRequestList(visibleRequests, 6) + commandDetailPager('requests', '요청', this.commandRequestPage, requestPages) + '</aside>';
		}
		renderCommandCenter() {
			const records = this.records;
			const summary = buildCommand(records), sourcePages = Math.max(1, Math.ceil(summary.sources.length / commandSourcePageSize));
			const blockedCount = summary.outcomes.find(outcome => outcome.id === 'blocked').requests.length;
			this.commandSourcePage = Math.min(this.commandSourcePage, sourcePages - 1);
			const sources = visibleCommandSources(summary.sources, this.commandSourcePage);
			const sourceNodes = sources.map(source => '<button type="button" class="cc-source' + (this.selectedCommand === 'source:' + source.id ? ' selected' : '') + '" data-command-source="' + esc(source.id) + '" aria-pressed="' + (this.selectedCommand === 'source:' + source.id) + '"><span class="cc-node-icon">' + commandIcon(source.id === '__missing__' ? 'CircleHelp' : 'KeyRound') + '</span><span class="cc-node-copy"><strong title="' + esc(source.label) + '">' + esc(source.label) + '</strong></span><b>' + fmt(source.requests.length) + '</b></button>').join('');
			const sourcePager = sourcePages > 1 ? '<div class="cc-source-pager"><button type="button" data-command-source-page="-1" aria-label="이전 가상키 페이지"' + (this.commandSourcePage === 0 ? ' disabled' : '') + '>이전</button><span>' + (this.commandSourcePage + 1) + ' / ' + sourcePages + '</span><button type="button" data-command-source-page="1" aria-label="다음 가상키 페이지"' + (this.commandSourcePage === sourcePages - 1 ? ' disabled' : '') + '>다음</button></div>' : '';
			const outcomes = summary.outcomes.map(item => '<button type="button" class="cc-outcome ' + item.id + (this.selectedCommand === 'outcome:' + item.id ? ' selected' : '') + '" data-command-outcome="' + item.id + '" data-has-events="' + (item.requests.length > 0) + '" aria-pressed="' + (this.selectedCommand === 'outcome:' + item.id) + '"><span class="cc-node-icon">' + commandIcon(item.icon) + '</span><span class="cc-node-copy"><strong>' + esc(item.label) + '</strong></span><b class="cc-outcome-count">' + fmt(item.requests.length) + '</b></button>').join('');
			// Motion depicts the recorded aggregate paths, not individual requests or their timing.
			const wire = (kind, path, index, key) => '<path class="cc-wire ' + kind + '" data-live-key="' + esc(key) + '" d="' + path + '" />';
			const sourceLines = sources.map((source, index) => { const y = 46 + (index + .5) * (sourcePages > 1 ? 382 : 408) / Math.max(sources.length, 1); return wire('source', 'M 220 ' + y + ' C 350 ' + y + ', 340 250, 410 250', index, 'source:' + source.id); }).join('');
			const resultLines = summary.outcomes.map((item, index) => item.requests.length ? wire(item.id, 'M 590 250 C 665 250, 650 ' + (87 + index * 81.5) + ', 745 ' + (87 + index * 81.5), index, 'outcome:' + item.id) : '').join('');
			const network = `<section class="explore-card cc-network">
				<div class="explore-card-heading cc-network-heading"><h3>가상키에서 처리 결과까지</h3></div>
				<div class="cc-canvas" data-dense="${sources.length > 5}">
					<svg class="cc-wires" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">${sourceLines}${resultLines}</svg>
					<div class="cc-sources"><h4>가상키 <span>${fmt(summary.sources.length)}</span></h4>
						<div class="cc-source-items">${sourceNodes || '<div class="cc-empty">가상키 기록 없음</div>'}</div>${sourcePager}
					</div>
					<div class="cc-gateway"><div class="cc-dial"><div class="cc-dial-inner">
						<span class="cc-dial-icon">${commandIcon('Shield')}</span><small>KISEWAY</small><strong>${fmt(records.length)}</strong><span>요청</span>
					</div></div></div>
					<div class="cc-outcomes"><h4>처리 결과</h4><div class="cc-outcome-items">${outcomes}</div></div>
				</div>
			</section>`;
			const recent = records.slice().sort((a, b) => b.at - a.at).slice(0, 12).map(record => {
				const request = [record.method, record.requestPath].filter(Boolean).join(' ');
				const access = record.keyName || request || record.routeName || record.routePath || '—';
				const models = [...new Set([record.requestModel, record.responseModel].filter(Boolean))].join(' → ');
				const target = [record.keyName && request, record.providerName, models].filter(Boolean).join(' · ');
				const identity = record.userIdentity || record.clientIdentity || record.id;
				const context = [record.userIdentity ? record.clientIdentity : null, record.id].filter(value => value && value !== identity).join(' · ');
				const outcome = commandKind(record);
				return `<button type="button" class="cc-recent-row" data-explore-request="${esc(record.id)}">
					<span class="cc-recent-time">${time(record.at)}</span>
					<span class="cc-recent-source"><span class="cc-mini-icon">${commandIcon(record.userIdentity ? 'Users' : 'Network')}</span>
						<span><strong title="${esc(identity)}">${esc(identity)}</strong>${context ? `<small title="${esc(context)}">${esc(context)}</small>` : ''}</span>
					</span>
					<span class="cc-recent-arrow" aria-hidden="true">→</span>
					<span class="cc-recent-target"><strong title="${esc(access)}">${esc(access)}</strong>${target ? `<small title="${esc(target)}">${esc(target)}</small>` : ''}</span>
					<span class="cc-result-tags"><span class="cc-result-tag ${outcome}">${esc(commandOutcomes.find(item => item.id === outcome).label)}</span>
						${hasAllowDecision(record) ? '<span class="cc-result-tag allowed">허용 기록</span>' : ''}
					</span>
					<span class="cc-recent-more" aria-hidden="true">${commandIcon('ArrowUpRight')}</span>
				</button>`;
			}).join('');
			const range = this.minutes < 60 ? this.minutes + '분' : this.minutes / 60 + '시간';
			const correlationAlert = this.loadedAt && (!this.correlationAvailable || this.correlationTruncated) ? '<div class="explore-alert cc-correlation-alert">' + (this.correlationAvailable ? '파일 단계 정보를 일부만 조회했습니다.' : '파일 단계 정보를 조회하지 못했습니다.') + '</div>' : '';
			const liveStatus = this.connection === 'connected' ? '2초 자동 조회' : this.connection === 'loading' ? '로그 조회 중' : '로그 연결 오류';
			const recentHeaders = '<div class="cc-recent-columns" aria-hidden="true"><span>시간</span><span>클라이언트 / 요청</span><span></span><span>가상키 / 경로 · 제공자</span><span>처리 결과</span><span></span></div>';
			return `<div class="explore-page cc-page" data-connection="${esc(this.connection)}" data-has-records="${records.length > 0}">
				<div class="cc-heading"><h2>요청 흐름 관제</h2><div class="cc-heading-actions">
					<div class="cc-live" data-state="${esc(this.connection)}"><i></i><b>${liveStatus}</b>${this.loadedAt ? `<span>${time(this.loadedAt)} KST</span>` : ''}</div>
				</div></div>
				${this.truncated ? '<div class="explore-alert">로그 조회 상한 10,000건에 도달했습니다. 조회된 범위만 표시합니다.</div>' : ''}${correlationAlert}
				<div class="cc-summary">
					<div><span>${commandIcon('Network')} 요청</span><strong>${fmt(records.length)}</strong><small>최근 ${esc(range)}</small></div>
					<div><span>${commandIcon('Database')} HTTP 로그</span><strong>${fmt(summary.httpCount)}</strong></div>
					<div><span>${commandIcon('Shield')} 정책 기록</span><strong>${fmt(summary.policyCount)}</strong></div>
					<div class="cc-blocked-summary"><span>${commandIcon('ShieldX')} 차단 요청</span><strong data-command-block-count>${fmt(blockedCount)}</strong></div>
					<div class="cc-allow-summary"><span>${commandIcon('Check')} 허용 결정 기록</span><strong data-command-allow-count>${fmt(summary.allowCount)}</strong></div>
					<div><span>${commandIcon('KeyRound')} 가상키</span><strong>${fmt(summary.sources.filter(item => item.id !== '__missing__').length)}</strong></div>
				</div>
				<div class="explore-two-column cc-workspace">${network}${this.commandInspector(summary, summary.sources)}</div>
				<section class="explore-card cc-recent">
					<div class="explore-card-heading"><h3>최근 프롬프트 요청</h3></div>
					<div class="cc-recent-list">${recent ? recentHeaders + recent : this.empty(this.connection === 'error' ? '로그를 불러오지 못했습니다.' : '선택 기간에 요청 로그가 없습니다.')}</div>
				</section>
			</div>`;
		}
		wireCommand() {
			if (this.mode !== 'command') return;
			const canvas = this.element.querySelector('.cc-canvas'), svg = canvas?.querySelector('.cc-wires'), dial = canvas?.querySelector('.cc-dial');
			if (!canvas || !svg || !dial || getComputedStyle(svg).display === 'none') return;
			const bounds = canvas.getBoundingClientRect();
			if (!bounds.width || !bounds.height) return;
			const x = position => (position - bounds.left) * 1000 / bounds.width;
			const y = position => (position - bounds.top) * 500 / bounds.height;
			const dialBounds = dial.getBoundingClientRect(), gatewayY = y(dialBounds.top + dialBounds.height / 2);
			const num = value => value.toFixed(2);
			const update = (base, path) => {
				if (!base) return;
				base.setAttribute('d', path);
			};
			const sourcePaths = svg.querySelectorAll('.cc-wire.source');
			canvas.querySelectorAll('.cc-source').forEach((node, index) => {
				const rect = node.getBoundingClientRect(), start = x(rect.right), end = x(dialBounds.left), sourceY = y(rect.top + rect.height / 2), gap = end - start;
				update(sourcePaths[index], 'M ' + num(start) + ' ' + num(sourceY) + ' C ' + num(start + gap * .55) + ' ' + num(sourceY) + ', ' + num(end - gap * .5) + ' ' + num(gatewayY) + ', ' + num(end) + ' ' + num(gatewayY));
			});
			for (const outcome of commandOutcomes) {
				const node = canvas.querySelector('[data-command-outcome="' + outcome.id + '"]');
				const base = svg.querySelector('.cc-wire.' + outcome.id);
				if (!node || !base) continue;
				const rect = node.getBoundingClientRect(), start = x(dialBounds.right), end = x(rect.left), outcomeY = y(rect.top + rect.height / 2), gap = end - start;
				update(base, 'M ' + num(start) + ' ' + num(gatewayY) + ' C ' + num(start + gap * .5) + ' ' + num(gatewayY) + ', ' + num(end - gap * .55) + ' ' + num(outcomeY) + ', ' + num(end) + ' ' + num(outcomeY));
			}
		}
		renderTrace() {
			const query = this.traceQuery.toLocaleLowerCase();
			const matching = this.records.filter(item => !query || [item.id, item.clientIdentity, item.requestPath, item.keyName, item.routePath, item.routeName, item.providerName, item.requestModel].join(' ').toLocaleLowerCase().includes(query));
			if (!matching.some(item => item.id === this.selectedRequest)) this.selectedRequest = matching[0]?.id || null;
			const record = matching.find(item => item.id === this.selectedRequest);
			const pageSize = 40, pages = Math.max(1, Math.ceil(matching.length / pageSize));
			this.tracePage = Math.min(this.tracePage, pages - 1);
			const selectedIndex = record ? matching.findIndex(item => item.id === record.id) : -1;
			if (selectedIndex >= 0 && Math.floor(selectedIndex / pageSize) !== this.tracePage) this.tracePage = Math.floor(selectedIndex / pageSize);
			const visible = matching.slice(this.tracePage * pageSize, (this.tracePage + 1) * pageSize);
			const search = '<div class="explore-request-search explore-trace-search"><input type="search" data-trace-search value="' + esc(this.traceQuery) + '" aria-label="요청 로그 검색" placeholder="요청 ID · client_id · 경로 검색"><button type="button" data-apply-trace-search>검색</button><span>' + fmt(matching.length) + ' / ' + fmt(this.records.length) + '건</span></div>';
			const list = '<section class="explore-card explore-trace-list"><div class="explore-card-heading"><div><span class="explore-kicker">REQUEST LOGS</span><h3>요청 로그</h3></div><span>' + fmt(this.records.length) + '건</span></div>' + search + '<div class="explore-trace-items">' + visible.map(item => '<button type="button" data-explore-request="' + esc(item.id) + '" class="explore-trace-item' + (item.id === record?.id ? ' selected' : '') + '"><span class="explore-status ' + item.kind + '"></span><strong>' + esc(item.id) + '</strong><time>' + time(item.at) + '</time><small>' + esc(item.clientIdentity || 'client_id 미기록') + ' · ' + esc(item.requestPath || '경로 미기록') + '</small></button>').join('') + (visible.length ? '' : this.empty(this.records.length ? '검색 결과가 없습니다.' : '선택 기간에 요청 로그가 없습니다.')) + '</div>' + pageControls('trace', this.tracePage, matching.length, pageSize) + '</section>';
			if (!record) return this.shell('요청 기록 추적', '개별 요청에서 데모에 기록된 단계만 확인합니다.', '<div class="explore-trace-layout">' + list + '<section class="explore-card explore-trace-center">' + this.empty('요청을 검색하거나 로그를 선택하세요.') + '</section><div class="explore-inspector"><h3>선택된 요청 없음</h3></div></div>');
			const stages = traceStages(record), stage = stages[this.selectedStage] || stages[0];
			const stageCards = stages.map((item, index) => '<button type="button" class="explore-stage ' + (item.state === '관측' ? 'observed' : 'unknown') + (index === this.selectedStage ? ' selected' : '') + '" data-trace-step="' + index + '"><span>' + String(index + 1).padStart(2, '0') + ' · ' + esc(item.state) + '</span><strong>' + esc(item.name) + '</strong><small>' + esc(item.detail) + '</small></button>').join('');
			const center = '<section class="explore-card explore-trace-center"><div class="explore-card-heading"><div><span class="explore-kicker">REQUEST / ' + esc(record.id) + '</span><h3>' + esc(record.clientIdentity || 'client_id 미기록') + ' → ' + esc(record.keyName || record.routePath || '대상 미기록') + '</h3></div><span class="explore-result ' + record.kind + '">' + esc(statusText[record.kind]) + '</span></div><p class="explore-trace-subline">' + esc(record.method || '') + ' ' + esc(record.requestPath || '요청 경로 미기록') + ' · 전체 ' + (record.durationMs === null ? '처리 시간 미기록' : fmt(record.durationMs) + ' ms') + '</p><div class="explore-stage-grid">' + stageCards + '</div><div class="explore-stage-explanation"><strong>' + esc(stage.name) + ' · ' + esc(stage.state) + '</strong><p>' + esc(stage.note) + '</p></div><div class="explore-card-foot">단계별 시간은 기록되지 않습니다. 전체 소요 시간만 로그 값입니다.</div></section>';
			const right = '<div class="explore-inspector"><span class="explore-kicker">REQUEST INSPECTOR</span><h3>' + esc(record.id) + '</h3><p>' + time(record.at) + ' KST · ' + esc(statusText[record.kind]) + '</p><dl class="explore-trace-facts"><dt>client_id</dt><dd>' + esc(record.clientIdentity || '미기록') + '</dd><dt>가상키 / 경로</dt><dd>' + esc(record.keyName || record.routePath || '미기록') + '</dd><dt>제공자</dt><dd>' + esc(record.providerName || '미기록') + '</dd><dt>요청 모델</dt><dd>' + esc(record.requestModel || '미기록') + '</dd><dt>대표 HTTP 결과</dt><dd>' + esc(record.httpStatus ?? '미기록') + '</dd><dt>연결된 원본 HTTP 로그</dt><dd>' + fmt(record.httpLogs?.length || 1) + '건</dd><dt>전체 처리 시간</dt><dd>' + (record.durationMs === null ? '미기록' : fmt(record.durationMs) + ' ms') + '</dd></dl><h4>정책 결정</h4>' + this.decisionRows(record) + '<button type="button" class="explore-outline-action" data-open-detail="request" data-detail-id="' + esc(record.id) + '">' + (record.isCorrelatedRoot ? '통합 요청 과정 보기 →' : '원본 로그 상세 보기 →') + '</button><div class="explore-note">제공자 정보·HTTP 결과만으로 외부 송신 완료나 클라이언트 전달을 단정하지 않습니다.</div></div>';
			return this.shell('요청 기록 추적', 'Gateway가 관측한 요청·정책·결과를 시간 순서의 개념 흐름으로 봅니다.', '<div class="explore-trace-layout">' + list + center + right + '</div>');
		}
		render() {
			if (this.mode === '3d' || !this.data) return;
			const input = this.element.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement : null;
			const inputState = input ? { label: input.getAttribute('aria-label'), value: input.value, start: input.selectionStart, end: input.selectionEnd } : null;
			const previousInspector = this.mode === 'command' ? this.element.querySelector('.cc-inspector') : null;
			const inspectorKey = previousInspector?.dataset.inspectorKey, inspectorScroll = previousInspector?.scrollTop || 0;
			const active = this.mode === 'command' && this.element.querySelector('.cc-page')?.contains(document.activeElement) ? document.activeElement : null;
			const focusKey = active && ['commandSourcePage', 'commandInspectorPage', 'commandSource', 'commandOutcome', 'exploreRequest'].find(key => active.dataset[key] !== undefined);
			const focusValue = focusKey && active.dataset[focusKey];
			this.element.innerHTML = this.mode === 'command' ? this.renderCommandCenter() : this.mode === 'flow' ? this.renderFlow() : this.mode === 'clients' ? this.renderClients() : this.renderTrace();
			if (inputState) { const target = [...this.element.querySelectorAll('input')].find(node => node.getAttribute('aria-label') === inputState.label); if (target) { target.value = inputState.value; target.focus({ preventScroll: true }); target.setSelectionRange(inputState.start, inputState.end); } }
			if (focusKey) {
				const buttons = [...this.element.querySelectorAll('button')];
				let target = buttons.find(button => button.dataset[focusKey] === focusValue);
				if (focusKey === 'commandSourcePage' && target?.disabled) target = buttons.find(button => button.dataset.commandSourcePage !== undefined && !button.disabled);
				if (focusKey === 'commandInspectorPage' && target?.disabled) target = buttons.find(button => button.dataset.commandInspectorPage?.startsWith(focusValue.split(':')[0] + ':') && !button.disabled);
				target?.focus({ preventScroll: true });
			}
			const nextInspector = this.mode === 'command' ? this.element.querySelector('.cc-inspector') : null;
			if (inspectorKey && nextInspector?.dataset.inspectorKey === inspectorKey) nextInspector.scrollTop = inspectorScroll;
			if (this.mode === 'flow') requestAnimationFrame(() => this.wireFlow());
			if (this.mode === 'command') requestAnimationFrame(() => this.wireCommand());
			this.scheduleTraffic();
		}
	}

	return { buildFlow, buildClients, buildCommand, traceStages, create: (element, callbacks) => new Explorer(element, callbacks) };
});
