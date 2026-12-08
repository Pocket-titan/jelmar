import { syntaxTree } from "@codemirror/language";
import { RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";

/**
 * Role-based ("semantic-ish") highlighting for Python, on top of the regular token colors.
 *
 * styleTags can't do this: inside a ParamList / ArgList, lezer produces flat siblings
 * (`VariableName AssignOp VariableName`), so a path selector can't tell the parameter name in
 * `def f(rho_crust=rho_c)` from its default value. Here we look at the neighbouring nodes instead:
 *
 * - `.tok-parameter`: a name in a `def` / `lambda` parameter list (not a default value)
 * - `.tok-keywordArgument`: the name in a keyword argument, `f(x=...)` or `class A(metaclass=...)`
 * - `.tok-self`: every `self`
 */
const parameter = Decoration.mark({ class: "tok-parameter" });
const keywordArgument = Decoration.mark({ class: "tok-keywordArgument" });
const self = Decoration.mark({ class: "tok-self" });

function roleDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { doc } = view.state;
  const tree = syntaxTree(view.state);

  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter: (node) => {
        if (node.name !== "VariableName") return;

        const parent = node.node.parent?.name;
        const prev = node.node.prevSibling?.name;
        const next = node.node.nextSibling?.name;

        if (doc.sliceString(node.from, node.to) === "self") {
          builder.add(node.from, node.to, self);
        } else if (parent === "ParamList" && prev !== "AssignOp") {
          builder.add(node.from, node.to, parameter);
        } else if (parent === "ArgList" && next === "AssignOp") {
          builder.add(node.from, node.to, keywordArgument);
        }
      },
    });
  }

  return builder.finish();
}

export const pythonRoles = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = roleDecorations(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState)
      ) {
        this.decorations = roleDecorations(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
);
