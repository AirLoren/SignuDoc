import { PDFDict, PDFName, PDFStream, type PDFDocument } from "pdf-lib";

/**
 * Labels a form's field appearance streams as Form XObjects where the
 * program that filled the form left /Subtype out.
 *
 * Viewers forgive a missing /Subtype on a live widget, so the filled form
 * looks right while it is prepared and signed. Flattening draws each
 * appearance with the `Do` operator, and readers then skip any stream that
 * is not a Form XObject, so those values vanish from the sealed copy. Call
 * this before `getForm().flatten()`. Returns how many streams it labelled.
 */
export function labelFieldAppearanceStreams(document: PDFDocument): number {
  let labelled = 0;
  let fields;

  try {
    fields = document.getForm().getFields();
  } catch {
    return 0;
  }

  for (const field of fields) {
    for (const widget of field.acroField.getWidgets()) {
      const appearances = widget.dict.lookup(PDFName.of("AP"));

      if (!(appearances instanceof PDFDict)) {
        continue;
      }

      for (const key of ["N", "D", "R"]) {
        const entry = appearances.lookup(PDFName.of(key));
        // An entry is either one stream or a dictionary of streams by state.
        const streams =
          entry instanceof PDFStream
            ? [entry]
            : entry instanceof PDFDict
              ? entry
                  .values()
                  .map((value) => document.context.lookup(value))
                  .filter((value) => value instanceof PDFStream)
              : [];

        for (const stream of streams) {
          if (stream.dict.get(PDFName.of("Subtype")) === undefined) {
            stream.dict.set(PDFName.of("Type"), PDFName.of("XObject"));
            stream.dict.set(PDFName.of("Subtype"), PDFName.of("Form"));
            labelled += 1;
          }
        }
      }
    }
  }

  return labelled;
}
