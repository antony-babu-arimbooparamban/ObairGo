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

// "Kochi, Kerala, India" → { city: 'Kochi', country: 'India' }. "Remote" → nothing. Words in brackets count as parts: "Remote (India)" → India.
export function parseLocation(text) {
  const parts = String(text || '').replace(/[()]/g, ',').split(/[,|/;·•]|\s[-–]\s/).map(p => p.trim().replace(/\s+/g, ' ')).filter(p => p && !notPlaces.test(p));
  let country = '';
  for (let i = parts.length - 1; i >= 0 && !country; i -= 1) { const found = canonicalCountry(parts[i]) || codes[parts[i]]; if (found) { country = found; parts.splice(i, 1); } }
  // An unmatched two-letter code at the end (a state, or IN/CA/DE) is not the city.
  if (!country && parts.length > 1 && /^[A-Z]{2}$/.test(parts[parts.length - 1])) parts.pop();
  const city = (parts[0] || '').slice(0, 60);
  if (!country && city) country = cityCountry.get(city.toLowerCase()) || '';
  // A state or region alone ("Kerala") is not a city.
  const isRegionOnly = city && !parts.slice(1).length && cityCountry.has(city.toLowerCase()) && /^(kerala|karnataka|tamil nadu|maharashtra|telangana|california|texas)$/i.test(city);
  return { city: isRegionOnly ? '' : city, country };
}
