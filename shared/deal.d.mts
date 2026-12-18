export declare const HAND_SIZE: number;
export declare const BAD_PER_HAND: number;
export declare function isBadMultiple(multiple: number): boolean;
export declare function stackHand<T>(ordered: T[], isBad: (item: T) => boolean, opts?: { size?: number; bad?: number; random?: () => number; look?: (item: T) => string | null | undefined }): T[];
