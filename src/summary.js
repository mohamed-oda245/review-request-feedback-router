// The numbers a clinic manager wants: how many answered, the average, who needs a call.

function summarize(visits) {
  const asked = visits.filter((v) => v.requestedAt);
  const rated = asked.filter((v) => v.rating != null);
  const sum = rated.reduce((a, v) => a + v.rating, 0);
  const services = {};
  for (const v of rated) {
    const k = v.serviceEn || v.serviceAr;
    (services[k] = services[k] || []).push(v.rating);
  }
  return {
    asked: asked.length,
    rated: rated.length,
    replyRate: asked.length ? Math.round((rated.length / asked.length) * 1000) / 10 : null,
    average: rated.length ? Math.round((sum / rated.length) * 10) / 10 : null,
    low: rated.filter((v) => v.rating <= 3).length,
    byService: Object.entries(services).map(([service, r]) => ({ service, n: r.length, average: Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10 })),
  };
}

module.exports = { summarize };
