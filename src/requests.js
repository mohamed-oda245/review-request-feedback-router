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
