// Sends a form in place. The button says it is working, the outcome lands in
// the form's status line, and the page neither reloads nor scrolls. Without
// JavaScript the browser posts the form the plain way.

export interface Outcome {
	ok: boolean;
	/** The line to show under the button. */
	message: string;
}

interface Options {
	/** Where the outcome is written. */
	status: HTMLElement;
	/** Extra settings for the request, such as how a redirect is treated. */
	request?: RequestInit;
	/** Reads the server's answer. */
	read: (response: Response) => Promise<Outcome> | Outcome;
}

export function sendInPlace(form: HTMLFormElement, { status, request, read }: Options): void {
	const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
	if (!button) return;

	const label = button.textContent;
	let sending = false;

	const report = (outcome: Outcome) => {
		status.dataset.state = outcome.ok ? 'sent' : 'failed';
		status.textContent = outcome.message;
	};

	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (sending) return;

		// The button keeps the focus while it works, so it is marked busy, not disabled.
		sending = true;
		status.textContent = '';
		delete status.dataset.state;
		button.textContent = 'Sending…';
		button.setAttribute('aria-busy', 'true');
		button.setAttribute('aria-disabled', 'true');

		try {
			const response = await fetch(form.action, { method: 'POST', body: new FormData(form), ...request });
			const outcome = await read(response);
			if (outcome.ok) form.reset();
			report(outcome);
		} catch {
			report({ ok: false, message: 'The message could not be sent. Check your connection and try again.' });
		} finally {
			sending = false;
			button.textContent = label;
			button.removeAttribute('aria-busy');
			button.removeAttribute('aria-disabled');
		}
	});
}
