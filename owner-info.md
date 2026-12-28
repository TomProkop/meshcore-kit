# Contact of the operator

A proposal. MeshCore has `set owner.info` for a text about the operator, from firmware 1.12. It does not say what to write there. Most communities that say something about it recommend a name or callsign and an e-mail or Discord, each in its own form.

```
set owner.info Nickname|t.me/nickname|name@example.org
```

1. The first part is a nickname or callsign, the others are contacts. A name alone is better than nothing, but there should be at least one contact.
2. Each contact is a part of its own. Parts are separated by `|`, the firmware shows each on its own line.
3. The text alone tells which service a contact belongs to. It is an e-mail, a link without `https://` such as `t.me/nickname`, or the service and a name such as `Discord: nickname`, `Signal: nickname.12` or `Matrix: @nickname:example.org`. `@nickname` could be any of them. No service is preferred.
4. All of it fits in 119 bytes. The firmware cuts the rest without a warning, a letter with an accent takes two.
5. Anybody can read it without a password, so a home address or a phone number does not belong there.

A country can have the contacts before the name, the key is `owner` in its [file](countries). [owner.js](nodename/owner.js) reads what somebody has written for a service and puts the text together, without dependencies.

## What it is based on

The text is limited and split by the [firmware](https://github.com/meshcore-dev/MeshCore/blob/main/src/helpers/CommonCLI.cpp). Recommendations of 29 communities and guides were read in December 2026: 20 mention an e-mail, 14 Discord, 13 a callsign, 10 a name, 3 Telegram and 1 a phone number. No form was found that people really keep to, what operators write is not published anywhere. Examples: [Austria](https://meshcore.at/en/), [Michigan](https://michmesh.com/docs/MeshCore/Repeater-Setup/), [Nashville](https://nashme.sh/getting-started/meshcore/), [Netherlands](https://meshwiki.nl/wiki/Repeater_via_CLI_configureren), [Inland Northwest](https://inlandnwmesh.org/wiki/network-policies).
