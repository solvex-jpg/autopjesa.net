(function () {
  'use strict';
  const words = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const compact = value => words(value).replaceAll(' ', '');
  function listingSearch(query) {
    const tokens = words(query).split(' ').filter(Boolean);
    const useful = tokens.filter(token => token !== 'per');
    const terms = useful.length ? useful : tokens;
    return item => {
      if (!query) return true;
      if (!terms.length) return false;
      const make = compact(item.make);
      const alias = make === 'volkswagen' ? 'vw' : make === 'vw' ? 'volkswagen' : '';
      const text = words([item.title, item.category, item.make, alias, item.model, item.oem, item.city, item.description].join(' '));
      const tokens = text.split(' ');
      const codes = [compact(item.oem), compact(item.model), compact(item.make)];
      return terms.every(term => {
        if (/^\d+$/.test(term)) return tokens.includes(term) || codes.includes(term);
        return text.includes(term) || codes.some(code => code.includes(term));
      });
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = listingSearch;
  else window.listingSearch = listingSearch;
})();
