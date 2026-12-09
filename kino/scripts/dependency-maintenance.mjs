#!/usr/bin/env node

import { execFileSync } from 'node:child_process'

const registry = 'https://registry.npmjs.org'

function run(command, args) {
	return execFileSync(command, args, {
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
		maxBuffer: 128 * 1024 * 1024,
	})
}

async function getPackageMetadata(name, version) {
	try {
		const response = await fetch(
			`${registry}/${encodeURIComponent(name)}/${encodeURIComponent(version)}`,
			{
				signal: AbortSignal.timeout(10000),
			},
		)

		if (!response.ok) return null

		return await response.json()
	} catch {
		return null
	}
}

function collectDependencies(tree, packages = []) {
	if (!tree || typeof tree !== 'object') return packages

	if (Array.isArray(tree)) {
		for (const item of tree) {
			collectDependencies(item, packages)
		}

		return packages
	}

	for (const section of [
		'dependencies',
		'devDependencies',
		'optionalDependencies',
	]) {
		const dependencies = tree[section]

		if (!dependencies || typeof dependencies !== 'object') continue

		for (const [name, dependency] of Object.entries(dependencies)) {
			if (!dependency || typeof dependency !== 'object') continue

			const version = dependency.version

			if (version && !version.startsWith('link:')) {
				packages.push({ name, version })
			}

			collectDependencies(dependency, packages)
		}
	}

	return packages
}

async function main() {
	console.log('\nKino · Dependency maintenance\n')
	console.log('Checking installed dependencies for deprecation...\n')

	const output = run('pnpm', [
		'list',
		'-r',
		'--depth',
		'Infinity',
		'--json',
	])

	const workspace = JSON.parse(output)

	const packages = collectDependencies(workspace)

	const unique = [
		...new Map(
			packages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg]),
		).values(),
	]

	const deprecated = []
	let checked = 0

	const concurrency = 12

	for (let i = 0; i < unique.length; i += concurrency) {
		const batch = unique.slice(i, i + concurrency)

		const results = await Promise.all(
			batch.map(async pkg => {
				const metadata = await getPackageMetadata(
					pkg.name,
					pkg.version,
				)

				return metadata?.deprecated
					? { ...pkg, message: metadata.deprecated }
					: null
			}),
		)

		deprecated.push(...results.filter(Boolean))
		checked += batch.length

	}

	console.log()

	if (deprecated.length === 0) {
		console.log('✓ No deprecated installed packages found.\n')
		return
	}

	console.log(`Found ${deprecated.length} deprecated package(s):\n`)

	for (const pkg of deprecated) {
		console.log(`⚠ ${pkg.name}@${pkg.version}`)
		console.log(`  ${pkg.message}\n`)
	}

	console.log('No packages were modified.\n')
}

main().catch(error => {
	console.error('\nDependency maintenance failed:', error.message)

	// Maintenance must never prevent development from continuing.
	process.exitCode = 0
})
