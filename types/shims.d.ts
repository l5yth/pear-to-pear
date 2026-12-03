// SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// Declaration shim for `npm run docs:check` (SPEC D18): the dependencies that
// ship no types, and the `Bare` global, which no installed package declares.
// bare-hrtime, bare-os, bare-process and bare-fs ship their own index.d.ts;
// bare-buffer 3.7.1 declares the global `Buffer` in its `./global` export.

/// <reference types="bare-buffer/global" />

declare module 'hypercore'
declare module 'hyperswarm'
declare module 'hyperdht'
declare module 'corestore'
declare module '@hyperswarm/testnet'
declare module 'paparam'

/** The Bare runtime global, as far as this repository uses it. */
declare const Bare: {
  /** Command-line arguments of the process. */
  readonly argv: string[]
  /** Version of the Bare runtime, for example `v1.38.0`. */
  readonly version: string
  /** End the process with an exit code. */
  exit(code?: number): never
  /** Listen for a process event such as `exit` or `teardown`. */
  on(event: string, listener: (...args: any[]) => void): typeof Bare
}
