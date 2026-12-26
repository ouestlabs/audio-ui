# Security Policy

## Report a vulnerability

Report it in private, never in a public issue, discussion or pull request:

- [Report a vulnerability on GitHub](https://github.com/ouestlabs/audio-ui/security/advisories/new). Only you and the maintainers see the report.
- With no GitHub account, write to [contact.ouest.labs@gmail.com](mailto:contact.ouest.labs@gmail.com).

Say what we need to see it for ourselves:

- what is affected: a registry item, a package and its version, or a page of a site
- the steps, or a small project that shows it
- what someone could do with it
- the browser and the framework, when they matter

We answer in the report, agree with you on when it is made public, and credit you in the advisory unless you prefer otherwise.

## What is supported

| What | Supported |
| --- | --- |
| The registry `www.audio-ui.dev` serves: components, primitives, hooks, libs and the engine | As it is served today |
| `@audio-ui/icons` and `@audio-ui/cli` | The latest version on npm |
| The sites: `www.audio-ui.dev` with its API and MCP server, `daw.audio-ui.dev`, `lab.audio-ui.dev` | As they are deployed today |
| The agent skills in `skills/` | As they are on `main` |
| `@audio-ui/core`, `@audio-ui/react`, `@audio-ui/engine` and `@audio-ui/elements` | No: deprecated, they moved to the registry |

## A fix in the registry does not reach your project alone

What you install from the registry is copied into your project, so no package update brings you a fix. The advisory names the items it is in: add them again, and look at the difference before you commit it.

```sh
npx shadcn@latest add @audio-ui/<name> --overwrite
```

## In a dependency

Report a vulnerability of audio.js, UI SDK, shadcn/ui or another dependency to its own project. Tell us too when the way Audio UI uses it is what exposes people.
