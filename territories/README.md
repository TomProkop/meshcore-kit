# Territories

One file per country, named by its two-letter code. To change how names look in yours, edit the file and send a pull request. The page updates itself after the merge.

```json
{
  "source": "https://meshcore.cz/reference:regiony",
  "analyzer": "https://analyzer.meshcore.cz",
  "regions": ["cz", "cz-{area} cz", "cs"],
  "areas": {
    "CZ-64": "JMK"
  }
}
```

- `areas` – what OpenStreetMap calls the area and the code that goes into the name. The key can be an ISO code or a name like `Bezirk Gänserndorf`. The first match wins, so put smaller areas first.
- `regions` – optional, each item becomes a `region put` command.
- `source` – optional, where your community agreed on this.
- `analyzer` – optional, a CoreScope analyzer to check whether a name is taken.

To see what OpenStreetMap says about a place, open `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=48.34&lon=16.72`.
