# Zod Lenient Parse

A utility for leniently parsing data against Zod schemas, recursively using default values for missing or invalid fields.

## Usage

```ts
import { lenientParse } from '@li/zod-lenient-parse'
import { z } from 'zod'

const schema = z.object({
	name: z.string(),
	age: z.number(),
})

const data = { name: 'Alice' }
const defaultValue = { name: '', age: 30 }

const result = lenientParse(schema, data, defaultValue)
console.log(result) // { name: 'Alice', age: 30 }
```
