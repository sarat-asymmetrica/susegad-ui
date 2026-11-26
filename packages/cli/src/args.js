import { CliError } from './registry.js';

const VALUE_FLAGS = { '--dir': 'dir', '--registry': 'registry', '--ref': 'ref', '--base': 'base', '--harness': 'harness',
  '--template': 'template', '--register': 'register', '--look': 'register', '--lang': 'lang', '--site': 'site' };
const BOOL_FLAGS = {
  '--dry-run': 'dryRun', '--overwrite': 'overwrite', '--patch': 'patch', '--json': 'json',
  '--help': 'help', '-h': 'help', '--version': 'version', '-v': 'version', '--global': 'global', '--yes': 'yes', '-y': 'yes',
};

/**
 * susegad <command> [items...] [flags]. Accepts --flag value and --flag=value.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const args = { command: null, items: [] };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline;
    if (a.startsWith('--') && a.includes('=')) [a, inline] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
    if (a in VALUE_FLAGS) {
      const v = inline ?? argv[++i];
      if (v === undefined || v === '' || (inline === undefined && v.startsWith('-'))) throw new CliError(`${a} needs a value, for example ${a} ${{ '--dir': 'src/lib', '--registry': '../susegad-ui', '--ref': 'main', '--base': 'site', '--harness': 'claude', '--template': 'event', '--register': 'warm', '--look': 'warm', '--lang': 'en-IN,gom-Deva', '--site': 'https://conclave.example.in' }[a]}`);
      args[VALUE_FLAGS[a]] = v;
    } else if (a in BOOL_FLAGS) {
      args[BOOL_FLAGS[a]] = true;
    } else if (a.startsWith('-')) {
      throw new CliError(`Unknown option: ${a}. Run susegad --help for supported options.`);
    } else if (!args.command) {
      args.command = a;
    } else {
      args.items.push(a);
    }
  }
  return args;
}

export const HELP = `susegad: copy Susegad UI components and scenes into your project.

  susegad list                     list all registry items, grouped by type
  susegad info <item...>           show files, dependencies, budget, and prompt path for an item
  susegad add <item...>            copy items and their dependencies into your project
  susegad diff [item...]           show which copied files differ from the registry
  susegad create [dir]             scaffold a site from a template in an empty directory (English and Konkani)
  susegad skill                    install Susegad UI skills for an agent harness
  susegad check [item...]          run the lighter gate: tier, lints, and evidence pack (from the repo)

Options
  --dir <dir>           target directory (default src/lib; files land in <dir>/susegad/)
  --base <dir>          add: compute page import hints relative to this web root instead of cwd
  --registry <path>     registry location: a repo directory, an index file, a file: URL, or an
                        http(s):// URL. Defaults to the repo index when run inside the repo, or
                        the live registry (https://susegad.asymmetrica.ai/registry/registry.json).
  --ref <commit>        read the registry from a git commit, branch, or tag via git archive
                        instead of the working tree
  --dry-run             add: preview changes without writing files
  --overwrite           add: overwrite locally modified files
  --patch               diff: include line-by-line patches
  --json                list and info: output JSON

susegad create
  --template <name>     template name (default event)
  --register <name>     starting register: quiet (default), warm, or playful
  --lang <tags>         languages to generate, primary language first (default en-IN,gom-Deva,gom-Latn)
  --site <url>          canonical site URL for hreflang links
  --yes                 skip confirmation prompt

susegad skill
  --harness <name>      claude (default), codex, hermes, or opencode
  --global              install into the user-level skills directory instead of the project directory
  --dir <dir>           custom destination directory (overrides harness defaults)
  --overwrite           overwrite an existing skill installation

Examples
  susegad create my-event-site --register warm
  susegad create --lang en-IN,gom-Deva --site https://conclave.goa.gov.in --yes
  susegad add scene-kolam
  susegad add scene-paus --dir app/vendor --dry-run
  susegad add scene-kolam --dir site/vendor --base site   # site/ is the page's web root
  susegad diff scene-kolam --patch
  susegad add enquiry date-range --dir public/vendor --ref main
  susegad skill --harness claude --global`;
