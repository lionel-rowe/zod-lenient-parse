import * as z from 'zod'
import { lenientParse } from '@li/zod-lenient-parse'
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

Deno.test(lenientParse.name, () => {
	assertEquals(lenientParse(z.number(), {}, 7), 7)
	assertEquals(lenientParse(z.array(z.string()), {}, ['a']), ['a'])

	assertEquals(lenientParse(z.array(z.string()), ['a', 1], []), ['a'])
	assertEquals(lenientParse(z.array(z.string().optional()), ['a', 1], []), ['a'])
	assertEquals(lenientParse(z.array(z.string()), ['a', 1, 'b'], []), ['a', 'b'])
	assertEquals(lenientParse(z.array(z.string()), ['a', 'b'], ['a']), ['a', 'b'])
	assertEquals(lenientParse(z.array(z.string()), ['a'], ['a', 'b']), ['a'])

	assertEquals(lenientParse(Schema, defaults, defaults), defaults)
	assertEquals(lenientParse(Schema, {}, defaults), defaults)
	assertEquals(
		lenientParse(Schema, {
			name: 'X',
		}, defaults),
		{ ...defaults, name: 'X' },
	)

	assertEquals(
		lenientParse(Schema, {
			name: 88,
		}, defaults),
		defaults,
	)

	assertEquals(
		lenientParse(Schema, {
			age: '77',
		}, defaults),
		defaults,
	)

	assertEquals(
		lenientParse(Schema, {
			// wrong type, ignored
			isActive: 'no',
		}, defaults),
		{ ...defaults },
	)

	assertEquals(
		lenientParse(Schema, {
			name: 'X',
			// missing age, filled from defaults
			friends: [{ name: 'Y' }, { foo: 'bar' }],
		}, defaults),
		{ ...defaults, name: 'X', friends: [{ name: 'Y', age: 36 }, { name: 'Barbra', age: 36 }] },
	)

	assertEquals(
		lenientParse(Schema, {
			nested: 1,
		}, defaults),
		defaults,
	)

	assertEquals(
		lenientParse(Schema, {
			nested: null,
		}, defaults),
		defaults,
	)

	assertEquals(
		lenientParse(Schema, {
			nested: {
				hello: 'friend',
				world: '99',
				transformed: -99,
			},
		}, defaults),
		{ ...defaults, nested: { hello: 'friend', world: 123, transformed: '-99' } },
	)
})
