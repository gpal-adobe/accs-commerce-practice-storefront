function addBusinessDays(date, days) {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  let remaining = days;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0 && result.getDay() !== 6) remaining -= 1;
  }
  return result;
}

export function getDeliveryEstimate(count, now = new Date()) {
  if (!count) return 'Add items to see a demo delivery estimate.';

  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const earliest = formatter.format(addBusinessDays(now, 3));
  const latest = formatter.format(addBusinessDays(now, 5));
  return `Demo delivery estimate for ${count} ${count === 1 ? 'item' : 'items'}: ${earliest} - ${latest}.`;
}

export function mountDeliveryEstimate(ctx, count = ctx.count) {
  const message = document.createElement('div');
  message.className = 'cart__delivery-estimate';
  const estimate = document.createElement('p');
  estimate.setAttribute('role', 'status');
  estimate.setAttribute('aria-live', 'polite');
  estimate.setAttribute('aria-atomic', 'true');
  const note = document.createElement('p');
  note.textContent = 'Demo only: 3-5 business days from today in your local time. '
    + 'Weekends excluded; holidays not considered. Not a delivery guarantee.';
  message.append(estimate, note);
  estimate.textContent = getDeliveryEstimate(count);
  ctx.appendChild(message);
  ctx.onChange((next) => {
    estimate.textContent = getDeliveryEstimate(next.count ?? count);
  });
}
