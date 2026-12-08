# eolent-parties-react

The React implementation of the **Parties** add-on module of [Eolent](https://github.com/eolent/eolent): the npm package [`@eolent/parties`](packages/parties/README.md), the screens of companies with their addresses, people, relationship names and memberships, as a frontend module for the Eolent shell.

It is an add-on, not part of the kit (hub ADR 0013): it is built on the kit's published packages (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui` from [eolent-react](https://github.com/eolent/eolent-react)), which it takes as peer dependencies, and it is released together with the .NET module, [eolent-parties-dotnet](https://github.com/eolent/eolent-parties-dotnet), with the same version. Its API types are generated from that repository's golden OpenAPI description of the module.

| Version of `@eolent/parties` | Kit (`@eolent/*`)        | Backend (`Eolent.Parties`) |
| ---------------------------- | ------------------------ | -------------------------- |
| `0.2.0-alpha.6`              | `>=0.2.0-alpha.6 <0.3.0` | `0.2.0-alpha.6`            |
| `0.2.0-alpha.2`              | `>=0.2.0-alpha.1 <0.3.0` | `0.2.0-alpha.2`            |
| `0.2.0-alpha.1`              | `>=0.2.0-alpha.1 <0.3.0` | `0.2.0-alpha.1`            |

How to use it is in the [package README](packages/parties/README.md). How to work on it is in [`AGENTS.md`](AGENTS.md). Licence: Apache-2.0.
