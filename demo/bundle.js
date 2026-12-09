/* Browser bundle of src/: requests, router, summary. Same code as the tests. */
(function () {
  var modules = {}, cache = {};
  function define(n, f) { modules[n] = f; }
  function req(n) { if (cache[n]) return cache[n].exports; var m = { exports: {} }; cache[n] = m; modules[n](m, m.exports); return m.exports; }

define("requests", function (module, exports) {
// Which finished visits should get a feedback request now.
// A request goes out 2 to 24 hours after the visit, once, and only if the visit really finished.

function requestText(v, reviewUrl) {
  const ar = (v.lang || 'ar') === 'ar';
  return ar
    ? 'شكراً ' + v.name + ' على زيارتك. من ١ لـ ٥، تقيّم تجربتك في ' + (v.serviceAr || '') + ' كام؟ ردك بيساعدنا نتحسن.'
    : 'Thanks for visiting, ' + v.name + '. From 1 to 5, how was your ' + (v.serviceEn || 'visit') + '? Your answer helps us improve.';
}

function dueRequests(visits, nowISO) {
  const now = new Date(nowISO).getTime();
  const out = [];
  for (const v of visits) {
    if (v.status !== 'completed' || !v.completedAt || v.requestedAt) continue;
    const age = (now - new Date(v.completedAt).getTime()) / 3600000;
    if (age >= 2 && age <= 24) out.push({ visitId: v.id, action: 'request', text: requestText(v) });
  }
  return out;
}

// One polite nudge, 24 hours after the request, only if there is still no rating.
function dueNudges(visits, nowISO) {
  const now = new Date(nowISO).getTime();
  const out = [];
  for (const v of visits) {
    if (!v.requestedAt || v.rating != null || v.nudgedAt) continue;
    const age = (now - new Date(v.requestedAt).getTime()) / 3600000;
    if (age >= 24) {
      const ar = (v.lang || 'ar') === 'ar';
      out.push({ visitId: v.id, action: 'nudge', text: ar ? 'لو فاضي، رد برقم من ١ لـ ٥ على تجربتك. شكراً ' + v.name + '.' : 'If you have a moment, reply with a number from 1 to 5. Thank you, ' + v.name + '.' });
    }
  }
  return out;
}

module.exports = { dueRequests, dueNudges, requestText };

});

define("router", function (module, exports) {
// What happens to a rating once it arrives.
// Everyone who rates is offered the same public review link. A rating of 3 or lower ALSO alerts staff
// so a person can follow up privately. Nobody is hidden from the public review link because they were unhappy.

const LOW = 3;

function parseRating(text) {
  if (text == null) return null;
  const map = { '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5' };
  const s = String(text).replace(/[١-٥]/g, (c) => map[c]);
  const m = s.match(/[1-5]/);
  return m ? Number(m[0]) : null;
}

function route(visits) {
  const out = [];
  for (const v of visits) {
    if (v.rating == null) continue;
    const ar = (v.lang || 'ar') === 'ar';
    if (!v.reviewLinkSentAt) {
      out.push({ visitId: v.id, action: 'review_link', rating: v.rating,
        text: ar ? 'شكراً ' + v.name + '. لو تحب تشارك رأيك علناً، ده اللينك: {{REVIEW_URL}}' : 'Thank you, ' + v.name + '. If you would like to share your view publicly, here is the link: {{REVIEW_URL}}' });
    }
    if (v.rating <= LOW && !v.staffAlertedAt) {
      out.push({ visitId: v.id, action: 'staff_alert', rating: v.rating, comment: v.comment || '',
        text: 'Low rating (' + v.rating + '/5) from ' + v.name + ' after ' + (v.serviceEn || v.serviceAr) + '. Please call or message them personally.' });
    }
  }
  return out;
}

module.exports = { route, parseRating, LOW };

});

define("summary", function (module, exports) {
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

});

  window.RRR = { requests: req("requests"), router: req("router"), summary: req("summary") };
})();
