interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

class Toasts {
  items = $state<Toast[]>([]);
  #next = 1;

  show(message: string, action?: Toast["action"], ms = 6000) {
    const id = this.#next++;
    this.items = [...this.items.slice(-2), { id, message, action }];
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number) {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toasts = new Toasts();
