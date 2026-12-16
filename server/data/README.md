## in-pincodes.csv

India PIN code → place name / state / latitude / longitude lookup, used to turn a patient's
pincode and a dentist's clinic pincode into a straight-line distance for "nearby dentists".

- Source: https://github.com/sanand0/pincode (data/IN.csv), originally derived from GeoNames
  (http://download.geonames.org/export/zip/).
- License: CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/) — attribution required,
  given here.
- Columns: `key` (e.g. `IN/110001` — strip the `IN/` prefix for the plain 6-digit pincode),
  `place_name`, `admin_name1` (state), `latitude`, `longitude`, `accuracy`.
