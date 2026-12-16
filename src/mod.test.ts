import * as z from 'zod/mini'
import { LenientParser } from '@li/zod-lenient-parse'
import { assertEquals } from '@std/assert'

type Schema = z.infer<typeof Schema>
const Schema = z.object({
	name: z.string(),
	age: z.number(),
	friends: z.array(z.object({
		name: z.string(),
		age: z.number(),
	})),
	isActive: z.boolean(),
	nested: z.object({
		hello: z.string(),
		world: z.number(),
		transformed: z.transform((x) => String(x)),
	}),
})

const defaults: Schema = {
	name: 'Foobert',
	age: 42,
	friends: [{ name: 'Barbra', age: 36 }, { name: 'Bazza', age: 28 }],
	isActive: true,
	nested: {
		hello: 'hello',
		world: 123,
		transformed: 'transformed',
	},
}

Deno.test(LenientParser.prototype.parse.name, () => {
	assertEquals(new LenientParser(z.number()).parse({}, 7), 7)
	assertEquals(new LenientParser(z.array(z.string()), { arrayMergeStrategy: 'overwrite' }).parse({}, ['a']), ['a'])

	assertEquals(new LenientParser(z.array(z.string())).parse(['a', 1], []), ['a'])
	assertEquals(new LenientParser(z.array(z.optional(z.string()))).parse(['a', 1], []), ['a'])
	assertEquals(new LenientParser(z.array(z.string())).parse(['a', 1, 'b'], []), ['a', 'b'])
	assertEquals(new LenientParser(z.array(z.string())).parse(['a', 'b'], ['a']), ['a', 'b'])
	assertEquals(new LenientParser(z.array(z.string())).parse(['a'], ['a', 'b']), ['a'])

	assertEquals(new LenientParser(Schema).parse(defaults, defaults), defaults)
	assertEquals(new LenientParser(Schema).parse({}, defaults), defaults)
	assertEquals(
		new LenientParser(Schema).parse({
			name: 'X',
		}, defaults),
		{ ...defaults, name: 'X' },
	)

	assertEquals(
		new LenientParser(Schema).parse({
			name: 88,
		}, defaults),
		defaults,
	)

	assertEquals(
		new LenientParser(Schema).parse({
			age: '77',
		}, defaults),
		defaults,
	)

	assertEquals(
		new LenientParser(Schema).parse({
			// wrong type, ignored
			isActive: 'no',
		}, defaults),
		{ ...defaults },
	)

	assertEquals(
		new LenientParser(Schema, { arrayMergeStrategy: 'patchInvalid' }).parse({
			name: 'X',
			// missing age, filled from defaults
			friends: [{ name: 'Y' }, { foo: 'bar' }],
		}, defaults),
		{ ...defaults, name: 'X', friends: [{ name: 'Y', age: 36 }, { name: 'Barbra', age: 36 }] },
	)

	assertEquals(
		new LenientParser(Schema).parse({
			nested: 1,
		}, defaults),
		defaults,
	)

	assertEquals(
		new LenientParser(Schema).parse({
			nested: null,
		}, defaults),
		defaults,
	)

	assertEquals(
		new LenientParser(Schema).parse({
			nested: {
				hello: 'friend',
				world: '99',
				transformed: -99,
			},
		}, defaults),
		{ ...defaults, nested: { hello: 'friend', world: 123, transformed: '-99' } },
	)

	assertEquals(
		new LenientParser(
			z.object({
				enum: z.enum(['foo', 'bar', 'baz']),
				union: z.union([z.literal('foo'), z.literal('bar'), z.literal('baz')]),
			}),
		).parse(
			{},
			{ enum: 'bar', union: 'foo' },
		),
		{ enum: 'bar', union: 'foo' },
	)

	assertEquals(
		new LenientParser(
			z.union([
				z.object({ a: z.string(), b: z.string() }),
				z.object({ b: z.number() }),
			]),
		).parse(
			{ a: 'hello', b: 'world' },
			{ a: 'test', b: 'test' },
		),
		{ a: 'hello', b: 'world' },
	)

	assertEquals(
		new LenientParser(
			z.union([
				z.object({ a: z.string(), b: z.string() }),
				z.object({ b: z.number() }),
			]),
		).parse(
			{ b: 'world' },
			{ a: 'test', b: 'test' },
		),
		{ a: 'test', b: 'test' },
	)
})

const { lastError } = new LenientParser(Schema)

Deno.test(Object.keys({ lastError })[0]!, () => {
	const lp = new LenientParser(Schema)
	lp.parse({ nested: {} }, defaults)

	const invalidType = ({ path, expected }: { path: string[]; expected: string }) => ({
		path,
		code: 'invalid_type',
		expected,
		message: 'Invalid input',
	} as const)

	assertEquals(
		lp.lastError?.issues,
		[
			{ path: ['name'], expected: 'string' },
			{ path: ['age'], expected: 'number' },
			{ path: ['friends'], expected: 'array' },
			{ path: ['isActive'], expected: 'boolean' },
			{ path: ['nested', 'hello'], expected: 'string' },
			{ path: ['nested', 'world'], expected: 'number' },
		].map(invalidType),
	)
})
