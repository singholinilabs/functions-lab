// Shared shapes used across the studio. Types only: this file produces no JavaScript.

/** A point in the camera picture, 0 to 1 across and down. z is depth when the model gives it. */
export interface Point { x: number; y: number; z?: number; visibility?: number }
/** The 21 hand points from the hand model (0 is the wrist, 4 the thumb tip, 8 the index tip). */
export type Landmarks = Point[];
export type Side = 'left' | 'right';
export interface HandFlags { fist: boolean; pinched: boolean }

/** Face model signals by name, each 0 to 1 (for example eyeBlinkLeft, jawOpen). */
export type Shapes = Record<string, number>;
export interface HeadPose { pitch: number; yaw: number; x: number; y: number; size: number }
export interface Expressions { smile: boolean; puzzled: boolean; surprised: boolean; eyesClosed: boolean }
export interface BodyInfo { shoulderWidth: number; far: boolean; pointer: Point | null; leftUp: boolean; leftOut: boolean; bothUp: boolean }
export type EyeDirection = 'left' | 'right' | 'up' | 'down' | 'centre' | 'closed';
