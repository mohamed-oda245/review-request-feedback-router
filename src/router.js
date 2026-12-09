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
