// Writes the OpenAPI document to api/openapi.json, which web/ generates its types from.
import { writeFileSync } from 'node:fs';
import { generateOpenApi } from '../src/core/openapi/registry.js';
// Importing the routes registers their paths.
import '../src/modules/auth/auth.routes.js';
import '../src/modules/meta/meta.routes.js';

writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(generateOpenApi(), null, 2) + '\n');
console.log('✔ wrote api/openapi.json');
