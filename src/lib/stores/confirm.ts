import { writable } from "svelte/store";

export interface ConfirmRequest {
    title: string;
    body: string;
    confirmLabel: string;
    cancelLabel: string;
    settle: (confirmed: boolean) => void;
}

/** The question on screen, if any. */
export const confirmRequest = writable<ConfirmRequest | null>(null);

/** Asks the user to approve something that cannot be undone. Closing the dialog means no. */
export function askToConfirm(question: Omit<ConfirmRequest, "settle">): Promise<boolean> {
    return new Promise((resolve) => {
        confirmRequest.set({
            ...question,
            settle: (confirmed) => {
                confirmRequest.set(null);
                resolve(confirmed);
            },
        });
    });
}
