// Types for the vendored avr8js (the ATmega328P emulator, MIT). Only the parts the studio uses.
export class CPU { constructor(program: Uint16Array); cycles: number; tick(): void }
export function avrInstruction(cpu: CPU): void;
export enum PinState { Low, High, Input, InputPullUp }
export interface PortConfig { readonly __port?: never }
export const portBConfig: PortConfig, portCConfig: PortConfig, portDConfig: PortConfig;
export class AVRIOPort { constructor(cpu: CPU, config: PortConfig); addListener(f: () => void): void; pinState(bit: number): PinState; setPin(bit: number, high: boolean): void }
export interface TimerConfig { readonly __timer?: never }
export const timer0Config: TimerConfig, timer1Config: TimerConfig, timer2Config: TimerConfig;
export class AVRTimer { constructor(cpu: CPU, config: TimerConfig) }
export interface UsartConfig { readonly __usart?: never }
export const usart0Config: UsartConfig;
export class AVRUSART { constructor(cpu: CPU, config: UsartConfig, freqHz: number); onByteTransmit: ((byte: number) => void) | null; writeByte(byte: number): void }
export interface AdcConfig { readonly __adc?: never }
export const adcConfig: AdcConfig;
export class AVRADC { constructor(cpu: CPU, config: AdcConfig); channelValues: number[] }
