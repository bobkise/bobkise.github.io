/* Add observed results to the original 3D topology without relocating its nodes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KisewayCommand3D = api;
})(globalThis, function () {
  const outcomeTint = { blocked: [.96, .26, .36], policy: [1, .69, .2], error: [.91, .44, .24], normal: [.12, .76, .69], unknown: [.42, .50, .62] };
  function build(base, records, summary) {
    const right = Math.max(...base.plates.map(plate => plate.position[0] + plate.size[0] / 2));
    const x = right + 470;
    const outcomes = summary.outcomes.map((outcome, index) => ({
      id: 'outcome:' + outcome.id, kind: 'route', outcome: true, name: outcome.label, path: outcome.label,
      count: outcome.requests.length, parent: 'results', position: [x, 17, (index - 2) * 132], size: [24, 26, 24],
      tint: outcome.requests.length ? outcomeTint[outcome.id] : [.27, .34, .44], requests: outcome.requests,
    }));
    const nodes = [...base.nodes, ...outcomes];
    const resultByRequest = new Map(outcomes.flatMap(node => node.requests.map(record => [record.id, node.id])));
    const edgeId = record => base.edgeId(record) || 'result:' + record.id;
    const edges = base.aggregate(records).map(edge => ({ ...edge, resultTo: resultByRequest.get(edge.requests[0].id) }));
    for (const record of records) if (!base.edgeId(record)) {
      edges.push({ id: edgeId(record), from: record.sourceId, to: 'G-001', resultTo: resultByRequest.get(record.id),
        kind: record.kind, requests: [record], counts: base.counts([record]) });
    }
    return { ...base, nodes, nodeById: new Map(nodes.map(node => [node.id, node])), resultsLayout: true, summary, edges, edgeById: new Map(edges.map(edge => [edge.id, edge])), edgeId,
      plates: [...base.plates, { id: 'results', title: 'RESULTS', subtitle: '관측된 처리 결과', position: [x, -12, 0], size: [430, 16, 740] }],
    };
  }
  return { build };
});
