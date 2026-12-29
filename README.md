# design-picker

[日本語](README.ja.md)

**Pick a finished design in your browser. Your coding agent builds your deck or web page on top of it.**

![A grid of 30 sample designs: slide decks, landing pages, dashboards and app screens](docs/images/samples.jpg)

An [agent skill](https://agentskills.io) for Claude Code and Codex. It comes with <!--n:total-->119<!--/n--> finished HTML designs: <!--n:html-->67<!--/n--> slide decks and reports, and <!--n:ui-->52<!--/n--> web pages, dashboards and app screens. Each has several color themes. Choosing takes no AI: you look, click, and the agent starts from that HTML instead of a blank page.

**The sample designs, the picker screen and the skill's instructions are in Japanese.** Other languages have not been tested. Japanese fonts and line breaks are part of each design, so expect to adjust them.

![Picking a design and a color, then paging through the finished deck](docs/images/demo.gif)

The picker in this clip is the real one. The agent's working time is cut out. The finished deck was made by Claude with this skill, about a fictional library, and is in [docs/example](docs/example/index.html).

## Install

You need [Node.js](https://nodejs.org) 18 or later and a web browser. There are no npm packages to install.

**Claude Code**

```
/plugin marketplace add Ted0321/design-picker
/plugin install design-picker@design-picker
```

**Codex**

```
codex plugin marketplace add Ted0321/design-picker
codex plugin add design-picker@design-picker
```

**Or copy the folder.** `skills/design-picker` works on its own.

```
git clone --depth 1 https://github.com/Ted0321/design-picker
cd design-picker
```

| | macOS / Linux | Windows (PowerShell) |
|---|---|---|
| Claude Code | `mkdir -p ~/.claude/skills && cp -r skills/design-picker ~/.claude/skills/` | `mkdir -Force "$HOME/.claude/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.claude/skills/"` |
| Codex | `mkdir -p ~/.agents/skills && cp -r skills/design-picker ~/.agents/skills/` | `mkdir -Force "$HOME/.agents/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.agents/skills/"` |

Then start a new session.

## Ask

| Say something like | What happens |
|---|---|
| 「この内容で資料を作って」 Make a deck from this | The picker opens. Choose a design and a color |
| 「この数字で報告書を作って」 Make a report from these numbers | The picker opens on the chart-heavy designs |
| 「デザインはおまかせで、LPを作って」 Make a landing page, you choose the design | The agent draws one for you |
| 「候補を番号で見せて」 Show me numbered options | Six options in the chat, for when you are away from the PC |

The result is a folder with an `index.html` you can open, edit and host anywhere. It is not a PowerPoint or Google Slides file.

A design you have already been shown does not come back until you have seen the rest of its kind.

## Good to know

- **Google Fonts.** The picker, the samples and the pages you make load fonts from Google Fonts, so your browser contacts Google, which sees your IP address, when you open them. Offline, they fall back to fonts on your computer.
- **Nothing else is sent by the scripts.** The picker runs a small server on `127.0.0.1` only, with a one-time key in its address. It stops when you choose, cancel, close the page or run out of time (30 minutes). What you tell the agent goes to its provider as usual.
- **One file is kept outside the skill:** `~/.design-picker/seen.json`, a list of the designs and colors you have been shown. Results are kept for about a day in your temporary folder.
- **Decks on a phone.** A deck page is shrunk to fit the screen, so small text is hard to read. Most decks have an enlarge button (「拡大」) for that.
- **Screenshots.** The agent checks its work with screenshots if you have Node.js 22 or later and Chrome or Edge. It replaces only its own earlier screenshots, never your files.

### What has been tested

**In real use:** Windows 11 with Node.js 24 and 26, Chrome and Edge. Installing from a local copy works in Claude Code 2.1 and Codex CLI 0.180. Claude has built a deck and an admin screen with the skill from start to finish. Codex has built a three-page report from start to finish, with the design left to the agent.

**By automated tests only:** the [test workflow](.github/workflows/test.yml) passes on GitHub's Windows, macOS and Ubuntu machines. It runs the scripts on Node.js 18, 22 and 24, and clicks through the picker and takes screenshots in Chrome on Node.js 22. On Ubuntu it also opens every design at desktop width, and at phone width in the original colors.

**Not tested:** Safari and Firefox, real phones, and Codex building from a design chosen in the picker. Nobody has used the skill by hand on macOS or Linux yet. Reports are welcome.

## Remove

- Claude Code: `/plugin uninstall design-picker@design-picker`
- Codex: `codex plugin remove design-picker@design-picker`
- Copied folder: delete the `design-picker` folder from the skills folder.

To delete the record as well, remove the `.design-picker` folder from your home folder. To start over without removing the skill, tell the agent "forget the designs I have seen".

## License

There are two parts with separate licenses.

- **The picker, scripts and documents** are [MIT](LICENSE).
- **The sample designs** are adapted from open-source work by other people and keep the licenses of those works (MIT, Apache-2.0 or both). [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists every author, link and change.

This project is not affiliated with those authors, or with any company or product named in the notices. The companies, people and numbers in the samples are fictional. A few samples include pictures derived from AI-generated images; their `SOURCE.md` says so.

When you publish something built on a sample, keep every file whose name starts with `LICENSE`, and `SOURCE.md`, in the folder.

To add a design or run the tests, see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are in [CHANGELOG.md](CHANGELOG.md).
