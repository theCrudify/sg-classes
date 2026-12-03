// Writes the OpenAPI document to api/openapi.json, which web/ generates its types from.
import { writeFileSync } from 'node:fs';
import { generateOpenApi } from '../src/core/openapi/registry.js';
// Importing the routes registers their paths.
import '../src/routes.js';

writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(generateOpenApi(), null, 2) + '\n');
console.log('✔ wrote api/openapi.json');
