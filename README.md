# Zod Lenient Parse

A utility for leniently parsing data against Zod schemas, recursively filling in default values for missing or invalid fields.

## Usage

```ts
import { LenientParser } from '@li/zod-lenient-parse'
import * as z from 'zod'

const schema = z.object({
	name: z.string(),
	age: z.number(),
	nested: z.object({
		foo: z.string(),
		bar: z.number(),
	}),
})

const data = { name: 'Alice', age: 'not a number', nested: { bar: 42 } }
const defaultValue = { name: 'Bob', age: 30, nested: { foo: 'baz', bar: 0 } }

const parser = new LenientParser(schema)
const result = parser.parse(data, defaultValue)
console.log(result)
// => { name: "Alice", age: 30, nested: { foo: "baz", bar: 42 } }
console.log(z.prettifyError(parser.lastError))
// =>
// ✖ Invalid input: expected number, received string
//   → at age
// ✖ Invalid input: expected string, received undefined
//   → at nested.foo
```
