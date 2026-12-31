# VWorld map integration
The existing SVG aggregate map is preserved. The Actual Map switch uses the official VWorld 2D SDK, configured by the user's browser-only development key. The key is not part of the repository. Domain authorization must cover the actual URL; localhost needs its own authorization.
- Apartment markers use existing public dataset coordinates; missing coordinates are requested on selection only.
- Other property types locate the selected address using VWorld Geocoder. Search API resolves only matching names AND addresses when address conversion fails. Optional lookup of at most ten displayed records is sequential, and unverified points are omitted. API-derived coordinates are not stored permanently.
- Administrative boundaries use VWorld WMS. Existing aggregate data is a separate mode; markers carry existing screening grades, not measured pressure.
- The service owner should store server-side credentials securely if adding a backend. The browser SDK necessarily receives a domain-restricted client key.
