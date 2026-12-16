import type { core, ZodMiniType as ZodSchema } from 'zod/mini'

type ZodError = core.$ZodError<unknown>

/**
 * Behavior for handling arrays containing a mixture of valid and invalid elements:
 * - `dropAll`: Replace with an empty array.
 * - `overwrite`: Replace with the default value.
 * - `dropInvalid`: Remove invalid elements from the array.
 * - `patchInvalid`: Attempt to patch invalid elements with properties from the first element of the default array. If the default array is empty, the behavior is the same as `drop`.
 */
export type ArrayMergeStrategy = 'dropAll' | 'overwrite' | 'dropInvalid' | 'patchInvalid'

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

/** Lenient parser for Zod schemas. */
export class LenientParser<T> {
	#schema: ZodSchema<T>
	#options: LenientParseOptions
	lastError: ZodError | null = null

	constructor(schema: ZodSchema<T>, options?: Partial<LenientParseOptions>) {
		this.#schema = schema
		this.#options = { ...defaultOptions, ...options }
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
	parse(
		data: unknown,
		defaultValue: T,
	): T {
		this.lastError = null
		let x: core.util.SafeParseResult<T>

		try {
			x = this.#schema.safeParse(data)
			if (x.success) return x.data
			this.lastError = x.error

			x = this.#schema.safeParse(this.#parse(this.#schema, data, defaultValue))
			if (x.success) return x.data
		} catch (e) {
			// deno-lint-ignore no-console
			console.error(e)
		}

		x = this.#schema.safeParse(defaultValue)
		if (x.success) return x.data
		this.lastError ??= x.error
		throw x.error
	}

	// deno-lint-ignore no-explicit-any ban-types
	#parse(schema: any, data: any, defaultValue: any): {} {
		const x = schema.safeParse(data)
		if (x.success) return x.data

		const { def: { shape, element } = {} } = schema

		switch (schema.type) {
			case 'object': {
				if (data == null || typeof data !== 'object') return defaultValue

				return Object.fromEntries(
					Object.keys(shape).map((key) => [
						key,
						this.#parse(shape[key], data[key], defaultValue[key]),
					]),
				)
			}
			case 'array': {
				if (!Array.isArray(data)) return defaultValue

				const strategy = this.#options.arrayMergeStrategy

				if (strategy === 'overwrite') return defaultValue
				if (strategy === 'dropAll') return []

				if (strategy === 'dropInvalid' || !defaultValue?.length) {
					return data.flatMap((x) => {
						const parsed = element.safeParse(x)
						if (parsed.success) return parsed.data
						return NOTHING
					})
				}

				if (strategy === 'patchInvalid') {
					return data.flatMap((x) => {
						try {
							return this.#parse(element, x, defaultValue[0])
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
}

const NOTHING = [] as const
