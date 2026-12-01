// Export / import of a composition format as a file.
//
// File (UTF-8 JSON, one format per file). It holds no owner, no system flag, no id and no timestamps,
// so an imported format always belongs to the importing account and is never system defined:
//   {
//     "version": 1,
//     "name": "...",
//     "description": "..." | null,
//     "example": "..." | null,
//     "definition": { "stringToResidue": {...}, "allowedOrder": [...] | null,
//                     "openingDelimiter": ..., "closingDelimiter": ..., "allowNumberOmission": ... }
//   }
// "definition" is exactly what is stored for a format (see compositionFormat.js).

import { fromDefinition, validateFormat } from "./compositionFormat";

export const FILE_VERSION = 1;

/** The file content for a format as returned by GET api/data/getcompositionformat/{id} */
export function buildExportFile(format) {
    return {
        version: FILE_VERSION,
        name: format.name,
        description: format.description || null,
        example: format.example || null,
        definition: format.definition,
    };
}

/** File name for an exported format: the name of the format, without characters that file systems do not allow */
export function exportFileName(name) {
    const clean = (name || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim();
    return (clean || "composition format") + ".json";
}

/** Offers an object as a downloaded .json file */
export function downloadJson(filename, object) {
    const blob = new Blob([JSON.stringify(object, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isTextOrNull = (v) => v === undefined || v === null || typeof v === "string";

/**
 * Reads and validates the text of an export file with the rules of the definition dialog.
 *   residueIds : ids of the residues (composition.json), typeById : residue id -> ResidueType constant
 * Returns {errors: [message, ...]} when the file cannot be used, otherwise
 * {format: {name, description, example, texts, order, noOrder, left, right, omitOne}}, the state the dialog starts from.
 * A name that is already taken is NOT an error here: the dialog marks it so that the user can rename it.
 */
export function parseFormatFile(text, residueIds, typeById) {
    let file;
    try {
        file = JSON.parse(text);
    } catch (e) {
        return { errors: ["The file is not valid JSON."] };
    }
    if (!isObject(file) || file.version === undefined) {
        return { errors: ["This is not a composition format file (it has no version)."] };
    }
    if (file.version !== FILE_VERSION) {
        return {
            errors: [
                typeof file.version === "number" && file.version > FILE_VERSION
                    ? "This file was written by a newer version of the format (version " + file.version +
                      "). This application reads version " + FILE_VERSION + "."
                    : "The version of this file (" + file.version + ") is not supported. This application reads version " + FILE_VERSION + ".",
            ],
        };
    }

    const errors = [];
    if (typeof file.name !== "string" || file.name.trim() === "") errors.push("The file has no name.");
    if (!isTextOrNull(file.description)) errors.push("The description must be text.");
    if (!isTextOrNull(file.example)) errors.push("The example must be text.");

    const def = file.definition;
    if (!isObject(def)) {
        errors.push("The file has no definition.");
        return { errors };
    }

    // residues: everything that fromDefinition would silently leave out is an error here
    const knownTypes = new Set(Object.values(typeById));
    const texts = isObject(def.stringToResidue) ? def.stringToResidue : null;
    if (!texts || Object.keys(texts).length === 0) {
        errors.push("The definition does not contain any residue text.");
    } else {
        const typesSeen = new Set();
        Object.keys(texts).forEach((t) => {
            const type = texts[t];
            if (t.trim() === "") errors.push("A residue text is empty.");
            if (typeof type !== "string" || !knownTypes.has(type)) {
                errors.push('Unknown residue "' + type + '" (used for the text "' + t + '").');
            } else if (typesSeen.has(type)) {
                errors.push("The residue " + type + " has more than one text.");
            } else {
                typesSeen.add(type);
            }
        });
        // the order lists every defined text, or there is no order
        if (def.allowedOrder !== null && def.allowedOrder !== undefined) {
            if (!Array.isArray(def.allowedOrder)) {
                errors.push("The order must be a list of residue texts.");
            } else {
                const keys = Object.keys(texts);
                const order = def.allowedOrder;
                const sameSet =
                    order.length === keys.length &&
                    new Set(order).size === order.length &&
                    order.every((t) => typeof t === "string" && Object.prototype.hasOwnProperty.call(texts, t));
                if (!sameSet) errors.push("The order must list every residue text once, and nothing else.");
            }
        }
    }
    ["openingDelimiter", "closingDelimiter"].forEach((k) => {
        if (!isTextOrNull(def[k])) errors.push("The " + (k === "openingDelimiter" ? "opening" : "closing") + " character must be text.");
    });
    if (def.allowNumberOmission !== undefined && typeof def.allowNumberOmission !== "boolean") {
        errors.push("allowNumberOmission must be true or false.");
    }
    if (errors.length > 0) return { errors };

    // now the rules of the dialog itself
    const state = fromDefinition(def, residueIds, typeById);
    const result = validateFormat(
        { name: file.name, texts: state.texts, left: state.left, right: state.right },
        residueIds,
        [], // uniqueness of the name is left to the dialog
        null
    );
    if (!result.valid) {
        if (result.errors.name) errors.push(result.errors.name);
        if (result.errors.residues) errors.push(result.errors.residues);
        Object.keys(result.errors.residueTexts).forEach((id) =>
            errors.push("Residue " + id + ': "' + state.texts[id] + '": ' + result.errors.residueTexts[id])
        );
        if (result.errors.left) errors.push("Opening character: " + result.errors.left);
        if (result.errors.right) errors.push("Closing character: " + result.errors.right);
        return { errors };
    }

    return {
        format: {
            name: file.name.trim(),
            description: file.description || "",
            example: file.example || "",
            ...state,
        },
    };
}
