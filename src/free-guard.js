// Safety checks to never buy anything on epic-games, e.g. a paid base game of a free add-on.

// Text of the button on the product page. Paid games have 'Buy Now', 'Pre-Purchase' etc.
export const isFreeButton = text => (/^(get|claim|add to library)$/i).test(text.trim());

// The checkout of free games has 'Add to library'. For any other button (e.g. 'Place Order') every total in the checkout needs to be zero; refuse if there is none.
export const isFreeOrder = (buttonText, checkoutText) => {
  if ((/^add to library$/i).test(buttonText.trim())) return true;
  const totals = [...checkoutText.matchAll(/\btotal\b[^\d]{0,20}(\d[\d.,\s]*)/gi)].map(m => m[1]);
  return totals.length > 0 && totals.every(t => !(/[1-9]/).test(t));
};
