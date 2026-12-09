// The fixed country list for the Country tag (D101), with the short forms job posts often use.
export const countries = [
  'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina', 'Armenia', 'Australia', 'Austria', 'Azerbaijan',
  'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin', 'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi',
  'Cambodia', 'Cameroon', 'Canada', 'Cape Verde', 'Central African Republic', 'Chad', 'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica', 'Croatia', 'Cuba', 'Cyprus', 'Czechia',
  'Democratic Republic of the Congo', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic',
  'Ecuador', 'Egypt', 'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia',
  'Fiji', 'Finland', 'France', 'Gabon', 'Gambia', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Grenada', 'Guatemala', 'Guinea', 'Guinea-Bissau', 'Guyana',
  'Haiti', 'Honduras', 'Hong Kong', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy', 'Ivory Coast',
  'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kiribati', 'Kosovo', 'Kuwait', 'Kyrgyzstan',
  'Laos', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg',
  'Madagascar', 'Malawi', 'Malaysia', 'Maldives', 'Mali', 'Malta', 'Marshall Islands', 'Mauritania', 'Mauritius', 'Mexico', 'Micronesia', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro', 'Morocco', 'Mozambique', 'Myanmar',
  'Namibia', 'Nauru', 'Nepal', 'Netherlands', 'New Zealand', 'Nicaragua', 'Niger', 'Nigeria', 'North Korea', 'North Macedonia', 'Norway',
  'Oman', 'Pakistan', 'Palau', 'Palestine', 'Panama', 'Papua New Guinea', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Puerto Rico', 'Qatar',
  'Romania', 'Russia', 'Rwanda', 'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines', 'Samoa', 'San Marino', 'Sao Tome and Principe', 'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia', 'Slovenia', 'Solomon Islands', 'Somalia', 'South Africa', 'South Korea', 'South Sudan', 'Spain', 'Sri Lanka', 'Sudan', 'Suriname', 'Sweden', 'Switzerland', 'Syria',
  'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Timor-Leste', 'Togo', 'Tonga', 'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Tuvalu',
  'Uganda', 'Ukraine', 'United Arab Emirates', 'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Vanuatu', 'Vatican City', 'Venezuela', 'Vietnam', 'Yemen', 'Zambia', 'Zimbabwe',
];

const aliases = {
  usa: 'United States', us: 'United States', 'u.s.': 'United States', 'u.s.a.': 'United States', 'united states of america': 'United States', america: 'United States',
  uk: 'United Kingdom', 'u.k.': 'United Kingdom', 'great britain': 'United Kingdom', britain: 'United Kingdom', england: 'United Kingdom', scotland: 'United Kingdom', wales: 'United Kingdom',
  uae: 'United Arab Emirates', 'u.a.e.': 'United Arab Emirates', emirates: 'United Arab Emirates', ksa: 'Saudi Arabia', 'czech republic': 'Czechia', holland: 'Netherlands',
  'the netherlands': 'Netherlands', korea: 'South Korea', 'republic of korea': 'South Korea', "côte d'ivoire": 'Ivory Coast', "cote d'ivoire": 'Ivory Coast', turkiye: 'Turkey', 'türkiye': 'Turkey',
  burma: 'Myanmar', swaziland: 'Eswatini', 'east timor': 'Timor-Leste', bharat: 'India', 'viet nam': 'Vietnam', 'russian federation': 'Russia', 'hong kong sar': 'Hong Kong', drc: 'Democratic Republic of the Congo',
};

// Places a post may name without a country. Only well-known cities, so a guess is rarely wrong.
const cities = {
  India: ['Bangalore', 'Bengaluru', 'Mumbai', 'Delhi', 'New Delhi', 'Gurgaon', 'Gurugram', 'Noida', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata', 'Kochi', 'Cochin', 'Trivandrum', 'Thiruvananthapuram', 'Ahmedabad', 'Jaipur', 'Coimbatore', 'Kozhikode', 'Calicut', 'Chandigarh', 'Indore', 'Mysore', 'Mysuru', 'Thrissur', 'Visakhapatnam', 'Lucknow', 'Bhubaneswar', 'Mangalore', 'Kerala', 'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Telangana'],
  'United States': ['New York', 'San Francisco', 'Seattle', 'Austin', 'Boston', 'Chicago', 'Los Angeles', 'Denver', 'Atlanta', 'San Jose', 'Mountain View', 'Palo Alto', 'California', 'Texas', 'Washington DC'],
  'United Kingdom': ['London', 'Manchester', 'Edinburgh', 'Birmingham', 'Bristol', 'Cambridge', 'Oxford', 'Glasgow', 'Leeds'],
  Ireland: ['Dublin', 'Cork', 'Galway'], Germany: ['Berlin', 'Munich', 'Hamburg', 'Frankfurt', 'Cologne', 'Stuttgart'], France: ['Paris', 'Lyon'], Netherlands: ['Amsterdam', 'Rotterdam', 'Utrecht', 'Eindhoven'],
  Canada: ['Toronto', 'Vancouver', 'Montreal', 'Ottawa', 'Calgary', 'Waterloo'], Australia: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide'],
  'United Arab Emirates': ['Dubai', 'Abu Dhabi', 'Sharjah'], 'Saudi Arabia': ['Riyadh', 'Jeddah'], Qatar: ['Doha'], Singapore: ['Singapore'], Japan: ['Tokyo', 'Osaka'], Spain: ['Madrid', 'Barcelona'], Portugal: ['Lisbon', 'Porto'], Sweden: ['Stockholm'], Poland: ['Warsaw', 'Krakow'],
};

// Two-letter codes from job pages' standard data ("Kochi, IN"), matched only in capitals. Codes that are also US state
// codes (IN Indiana, CA California, DE Delaware…) are left out; for those the city list decides.
const codes = { US: 'United States', GB: 'United Kingdom', UK: 'United Kingdom', AE: 'United Arab Emirates', SG: 'Singapore', AU: 'Australia', NZ: 'New Zealand', IE: 'Ireland', NL: 'Netherlands', FR: 'France', ES: 'Spain', PT: 'Portugal', SE: 'Sweden', NO: 'Norway', FI: 'Finland', DK: 'Denmark', JP: 'Japan', CN: 'China', BR: 'Brazil', MX: 'Mexico', ZA: 'South Africa', NG: 'Nigeria', KE: 'Kenya', PH: 'Philippines', MY: 'Malaysia', PK: 'Pakistan', LK: 'Sri Lanka', BD: 'Bangladesh', NP: 'Nepal', QA: 'Qatar', SA: 'Saudi Arabia', KW: 'Kuwait', OM: 'Oman', BH: 'Bahrain', PL: 'Poland', CH: 'Switzerland', AT: 'Austria', BE: 'Belgium', IT: 'Italy', EG: 'Egypt', TR: 'Turkey', KR: 'South Korea', TW: 'Taiwan', HK: 'Hong Kong', TH: 'Thailand', VN: 'Vietnam' };

const byLower = new Map([...countries.map(c => [c.toLowerCase(), c]), ...Object.entries(aliases)]);
const cityCountry = new Map(Object.entries(cities).flatMap(([country, list]) => list.map(city => [city.toLowerCase(), country])));

// The country's name as the list writes it, or '' when it is not a country.
export function canonicalCountry(value) {
  return byLower.get(String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()) || '';
}

const notPlaces = /^(remote|hybrid|on-?site|onsite|work from home|wfh|anywhere|worldwide|global|multiple locations?|various|n\/?a|in office|office)$/i;

// Three-letter codes ("IND - Telangana - Hyderabad") always name a country.
const codes3 = { IND: 'India', USA: 'United States', GBR: 'United Kingdom', IRL: 'Ireland', DEU: 'Germany', FRA: 'France', ESP: 'Spain', NLD: 'Netherlands', CAN: 'Canada', AUS: 'Australia', SGP: 'Singapore', ARE: 'United Arab Emirates', NZL: 'New Zealand', PRT: 'Portugal', POL: 'Poland', SWE: 'Sweden', CHE: 'Switzerland', JPN: 'Japan' };
// Two-letter codes that are also US state codes. One counts as a country only when it is the person's own (D108):
// for someone in India, "Kochi, IN" is India; for anyone else IN stays Indiana.
const unclearCodes = { IN: 'India', CA: 'Canada', DE: 'Germany', ID: 'Indonesia', IL: 'Israel', CO: 'Colombia', AR: 'Argentina', PA: 'Panama', MT: 'Malta', GA: 'Gabon', MA: 'Morocco' };
// States and regions: never a city.
const regions = new Set(['kerala', 'karnataka', 'tamil nadu', 'maharashtra', 'telangana', 'andhra pradesh', 'gujarat', 'rajasthan', 'uttar pradesh', 'west bengal', 'haryana', 'punjab', 'goa', 'delhi ncr', 'ncr', 'california', 'texas', 'new york state', 'washington state', 'ontario', 'quebec', 'british columbia', 'bavaria', 'catalonia', 'county dublin', 'county cork', 'county galway', 'northern ireland', 'scotland', 'wales', 'england', 'europe', 'emea', 'apac', 'asia']);
const regionCountry = Object.fromEntries([...regions].map(r => [r, ['california', 'texas', 'new york state', 'washington state'].includes(r) ? 'United States' : ['ontario', 'quebec', 'british columbia'].includes(r) ? 'Canada' : r === 'bavaria' ? 'Germany' : r === 'catalonia' ? 'Spain' : r.startsWith('county') ? 'Ireland' : ['northern ireland', 'scotland', 'wales', 'england'].includes(r) ? 'United Kingdom' : ['europe', 'emea', 'apac', 'asia'].includes(r) ? '' : 'India']));
const isCode = part => /^[A-Z]{2,3}$/.test(part);

// "Kochi, Kerala, India" → { city: 'Kochi', country: 'India' }. "Remote" → nothing. Words in brackets count as parts:
// "Remote (India)" → India. `home` is the person's own country, used only for unclear codes like IN.
export function parseLocation(text, { home = '' } = {}) {
  const parts = String(text || '').replace(/[()]/g, ',').split(/[,|/;·•]|\s[-–]\s/).map(p => p.trim().replace(/\s+/g, ' ')).filter(p => p && !notPlaces.test(p));
  const homeCountry = canonicalCountry(home);
  const countryOf = part => canonicalCountry(part) || codes[part] || codes3[part] || (unclearCodes[part] && unclearCodes[part] === homeCountry ? homeCountry : '');
  let country = '';
  for (let i = parts.length - 1; i >= 0 && !country; i -= 1) { const found = countryOf(parts[i]); if (found) { country = found; parts.splice(i, 1); } }
  // Codes left over (a state, or IN for someone outside India) and regions are not the city.
  const places = parts.filter(p => !isCode(p) && !regions.has(p.toLowerCase()) && !countryOf(p) && !/^county\s/i.test(p));
  const city = (places.find(p => cityCountry.has(p.toLowerCase())) || places[0] || '').slice(0, 60);
  if (!country && city) country = cityCountry.get(city.toLowerCase()) || '';
  if (!country) country = parts.map(p => regionCountry[p.toLowerCase()]).find(Boolean) || '';
  return { city, country };
}

// True when a Location value is really a code, a country or a region, which older versions saved by mistake.
export const notACity = name => isCode(name) || !!canonicalCountry(name) || regions.has(String(name).toLowerCase());

// A country's flag (D110): the two-letter region code from the platform's own region names, shown as an emoji flag.
let flagCodes = null;
// Retired codes the platform still names (DD East Germany, BU Burma…): they have no flag.
const retired = new Set(['DD', 'BU', 'YU', 'ZR', 'TP', 'FX', 'CS', 'SU', 'AN', 'NT', 'YD', 'QO', 'EU', 'EZ', 'UN', 'XA', 'XB']);
function regionCodes() {
  if (flagCodes) return flagCodes;
  // Names the platform writes differently, and old codes (BU for Myanmar) it still knows.
  flagCodes = new Map(Object.entries({ Congo: 'CG', 'Democratic Republic of the Congo': 'CD', Myanmar: 'MM', 'Antigua and Barbuda': 'AG', 'Bosnia and Herzegovina': 'BA', 'Hong Kong': 'HK', 'Ivory Coast': 'CI', Palestine: 'PS', 'Saint Kitts and Nevis': 'KN', 'Saint Lucia': 'LC', 'Saint Vincent and the Grenadines': 'VC', 'Sao Tome and Principe': 'ST', 'Trinidad and Tobago': 'TT' }));
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a += 1) for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a, b);
      let name = '';
      try { name = names.of(code); } catch { continue; }
      if (!name || name === code || retired.has(code)) continue;
      const country = canonicalCountry(name) || canonicalCountry(name.replace(/\s*\(.*\)$/, '')) || canonicalCountry(name.replace(/\s*-\s*.*$/, ''));
      if (country && !flagCodes.has(country)) flagCodes.set(country, code);
    }
  } catch { /* Without Intl region names there are no flags. */ }
  return flagCodes;
}
export function countryFlag(country) {
  const code = regionCodes().get(canonicalCountry(country));
  return code ? String.fromCodePoint(...[...code].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '';
}
