import type { ZodMiniType as ZodSchema } from 'zod/mini'

/**
 * Behavior for handling arrays containing a mixture of valid and invalid elements:
 * - `empty`: Replace with an empty array
 * - `overwrite`: Replace with the default value
 * - `drop`: Remove invalid elements from the array
 * - `patch`: Attempt to patch invalid elements with properties from the first element of the default array
 */
export type ArrayMergeStrategy = 'empty' | 'overwrite' | 'dropInvalid' | 'patchInvalid'

/** Options for lenient parsing */
export type LenientParseOptions = {
	/**
	 * Behavior for handling arrays containing a mixture of valid and invalid elements.
	 * See {@linkcode ArrayMergeStrategy} for semantics.
	 * @default {'dropInvalid'}
	 */
	arrayMergeStrategy: ArrayMergeStrategy
}

const defaultOptions: LenientParseOptions = {
	arrayMergeStrategy: 'dropInvalid',
}

/**
 * Parses data against a Zod schema leniently, recursively using default values for missing or invalid fields.
 *
 * @param schema The Zod schema to validate against
 * @param data The data to be parsed
 * @param defaultValue The default value to use if parsing fails (or adopt recursively if parsing partially succeeds)
 * @param options The options for lenient parsing, including invalid array behavior
 * @returns The parsed data
 */
export function lenientParse<T>(
	schema: ZodSchema<T>,
	data: unknown,
	defaultValue: NoInfer<T>,
	options?: Partial<LenientParseOptions>,
): T {
	try {
		let x = schema.safeParse(data)
		if (x.success) return x.data
		x = schema.safeParse(_lenientParse(schema, data, defaultValue, { ...defaultOptions, ...options }))
		if (x.success) return x.data
	} catch (e) {
		// deno-lint-ignore no-console
		console.error(e)
	}

	return schema.safeParse(defaultValue).data ?? structuredClone(defaultValue)
}

// deno-lint-ignore no-explicit-any ban-types
function _lenientParse(schema: any, data: any, defaultValue: any, options: LenientParseOptions): {} {
	const x = schema.safeParse(data)
	if (x.success) return x.data

	const { def: { shape, element } = {} } = schema

	switch (schema.type) {
		case 'object': {
			if (data == null || typeof data !== 'object') return defaultValue

			return Object.fromEntries(
				Object.keys(shape).map((key) => [
					key,
					_lenientParse(shape[key], data[key], defaultValue[key], options),
				]),
			)
		}
		case 'array': {
			if (!Array.isArray(data)) return defaultValue

			const strategy = options.arrayMergeStrategy

			if (strategy === 'overwrite') return defaultValue
			if (strategy === 'empty') return []

			if (strategy === 'dropInvalid' || !defaultValue?.length) {
				return data.flatMap((x) => {
					const parsed = element.safeParse(x)
					return parsed.success ? parsed.data : NOTHING
				})
			}

			if (strategy === 'patchInvalid') {
				return data.flatMap((x) => {
					try {
						return _lenientParse(element, x, defaultValue[0], options)
					} catch {
						return NOTHING
					}
				})
			}

			// type check to ensure all `arrayMergeStrategy` cases are handled
			const _: never = strategy
			throw new Error(`Invalid arrayMergeStrategy: ${strategy}`)
		}
		default: {
			return defaultValue
		}
	}
}

const NOTHING = [] as const
