#!/usr/bin/env node
/**
 * validate-json-examples.js
 * -------------------------------------------------------------------------
 * Delivery Governance Harness — example validation quality gate.
 *
 * Validates every intermediate-model JSON example under `skills/<skill>/examples/`
 * against its JSON Schema in `shared/schemas/`. This enforces the framework's
 * core contract: every Skill produces a schema-valid intermediate JSON model
 * BEFORE any human-facing output is rendered.
 *
 * Design goals:
 *   - ZERO runtime dependencies (no `npm install`). Runs with plain Node.js.
 *   - Implements the small subset of JSON Schema draft-07 actually used by the
 *     schemas in this repository (type, required, properties, additionalProperties,
 *     items, $ref to local #/definitions, enum, const, minimum, integer/number).
 *   - Clear, actionable error messages with JSON pointer-style paths.
 *
 * Usage:
 *   node scripts/validate-json-examples.js
 *
 * Exit code 0 = all examples valid; 1 = at least one failure (CI-friendly).
 * -------------------------------------------------------------------------
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SCHEMA_DIR = path.join(ROOT, 'shared', 'schemas');
const SKILLS_DIR = path.join(ROOT, 'skills');

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Read and parse a JSON file, failing loudly with the file path on error. */
function readJson(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    throw new Error(`Cannot read file: ${file} (${err.message})`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${file}: ${err.message}`);
  }
}

/** Recursively collect files matching a predicate. */
function walk(dir, predicate, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate, acc);
    } else if (predicate(full)) {
      acc.push(full);
    }
  }
  return acc;
}

/** Resolve a local JSON pointer ref like "#/definitions/item" against a root schema. */
function resolveRef(ref, rootSchema) {
  if (!ref.startsWith('#/')) {
    throw new Error(`Unsupported $ref (only local refs are supported): ${ref}`);
  }
  const segments = ref.slice(2).split('/');
  let node = rootSchema;
  for (const seg of segments) {
    node = node[seg];
    if (node === undefined) {
      throw new Error(`Cannot resolve $ref: ${ref}`);
    }
  }
  return node;
}

// ---------------------------------------------------------------------------
// Minimal JSON Schema (draft-07 subset) validator
// ---------------------------------------------------------------------------

function typeOf(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  if (Number.isInteger(value)) return 'integer';
  return typeof value; // 'object' | 'string' | 'number' | 'boolean'
}

/** A `number` schema accepts integers; an `integer` schema requires integers. */
function typeMatches(expected, actual) {
  if (expected === 'number') return actual === 'number' || actual === 'integer';
  return expected === actual;
}

/**
 * Validate `data` against `schema`. `rootSchema` is the full schema document
 * (needed to resolve $ref). Pushes human-readable messages onto `errors`.
 */
function validate(data, schema, rootSchema, instancePath, errors) {
  // Follow $ref first.
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, rootSchema);
    validate(data, resolved, rootSchema, instancePath, errors);
    return;
  }

  // const
  if (Object.prototype.hasOwnProperty.call(schema, 'const')) {
    if (data !== schema.const) {
      errors.push(`${instancePath || '/'}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(data)}`);
    }
  }

  // enum
  if (Array.isArray(schema.enum)) {
    if (!schema.enum.some((opt) => opt === data)) {
      errors.push(`${instancePath || '/'}: ${JSON.stringify(data)} is not one of ${JSON.stringify(schema.enum)}`);
    }
  }

  // type
  if (schema.type) {
    const actual = typeOf(data);
    if (!typeMatches(schema.type, actual)) {
      errors.push(`${instancePath || '/'}: expected type "${schema.type}", got "${actual}"`);
      return; // further checks are meaningless on a type mismatch
    }
  }

  // numeric constraint
  if (typeof data === 'number' && typeof schema.minimum === 'number') {
    if (data < schema.minimum) {
      errors.push(`${instancePath || '/'}: ${data} is below minimum ${schema.minimum}`);
    }
  }

  // object
  if (typeOf(data) === 'object') {
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(data, key)) {
          errors.push(`${instancePath || '/'}: missing required property "${key}"`);
        }
      }
    }
    const props = schema.properties || {};
    for (const key of Object.keys(data)) {
      const childPath = `${instancePath}/${key}`;
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        validate(data[key], props[key], rootSchema, childPath, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${childPath}: additional property "${key}" is not allowed`);
      }
    }
  }

  // array
  if (typeOf(data) === 'array' && schema.items) {
    data.forEach((item, i) => {
      validate(item, schema.items, rootSchema, `${instancePath}/${i}`, errors);
    });
  }
}

// ---------------------------------------------------------------------------
// Schema selection
// ---------------------------------------------------------------------------

/**
 * Decide which schema an example file should be validated against.
 *   - Any file whose name contains "email" → the shared outlook-email schema.
 *   - Otherwise map by the example's `meta.skill` → `<skill>.schema.json`.
 */
function schemaFileFor(file, data) {
  const base = path.basename(file).toLowerCase();
  if (base.includes('email')) return path.join(SCHEMA_DIR, 'outlook-email.schema.json');

  const skill = data && data.meta && data.meta.skill;
  if (!skill) {
    throw new Error(`Cannot determine schema: missing meta.skill and filename is not an email example`);
  }
  return path.join(SCHEMA_DIR, `${skill}.schema.json`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const examples = walk(
    SKILLS_DIR,
    (f) => f.endsWith('.json') && path.dirname(f).split(path.sep).includes('examples')
  ).sort();

  if (examples.length === 0) {
    console.error('No example JSON files found under skills/**/examples/.');
    process.exit(1);
  }

  let failures = 0;
  console.log(`Validating ${examples.length} example file(s)...\n`);

  for (const file of examples) {
    const rel = path.relative(ROOT, file);
    let data;
    let schema;
    let schemaPath;
    try {
      data = readJson(file);
      schemaPath = schemaFileFor(file, data);
      schema = readJson(schemaPath);
    } catch (err) {
      failures++;
      console.log(`✗ ${rel}\n    ${err.message}\n`);
      continue;
    }

    const errors = [];
    validate(data, schema, schema, '', errors);

    if (errors.length === 0) {
      console.log(`✓ ${rel}  (${path.basename(schemaPath)})`);
    } else {
      failures++;
      console.log(`✗ ${rel}  (${path.basename(schemaPath)})`);
      for (const e of errors) console.log(`    - ${e}`);
      console.log('');
    }
  }

  console.log(`\n${examples.length - failures}/${examples.length} valid.`);
  if (failures > 0) {
    console.error(`${failures} example(s) failed validation.`);
    process.exit(1);
  }
  console.log('All examples are valid. ✅');
}

main();
