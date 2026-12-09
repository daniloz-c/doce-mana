const whatsappNumber = '5547984572173';

function formatPrice(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function createDirectCheckout(items, total, orderId, customerName) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Seu carrinho está vazio. Adicione produtos para fazer um pedido.');
  }

  const lines = items.map(item => `• ${item.quantity}x ${item.name} — ${formatPrice(item.price * item.quantity)}`);
  const message = [
    'Olá! Gostaria de fazer um pedido na Doce Maná. ♡',
    '',
    '*Resumo do pedido:*',
    ...(orderId ? [`Pedido #${orderId}`] : []),
    ...(customerName ? [`Cliente: ${customerName}`] : []),
    ...lines,
    '',
    `*Total: ${formatPrice(total)}*`,
    '',
    'Gostaria de combinar o pagamento e a entrega ou retirada.'
  ].join('\n');

  return { url: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}` };
}

// Keep the same token after an uncertain response, including after a reload.
export async function registerWhatsAppCheckout(items, { api, storage, customerName, randomUUID = () => crypto.randomUUID() }) {
  if (!Array.isArray(items) || !items.length) throw new Error('Seu carrinho está vazio. Adicione produtos para fazer um pedido.');
  const name = typeof customerName === 'string' ? customerName.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 100) throw new Error('Informe seu nome (até 100 caracteres) para finalizar o pedido.');
  const orderItems = items.map(item => ({ product_id: item.id, quantity: item.quantity }))
    .sort((a, b) => a.product_id - b.product_id);
  const signature = JSON.stringify({ items: orderItems, customer_name: name });
  let pending;
  try { pending = JSON.parse(storage.getItem('doce-pending-order')); } catch {}
  if (pending?.signature !== signature || !pending?.request_id) {
    pending = { signature, request_id: randomUUID() };
    storage.setItem('doce-pending-order', JSON.stringify(pending));
  }
  const result = await api.createWhatsAppOrder({ request_id: pending.request_id, customer_name: name, items: orderItems });
  if (!result.success || !result.order?.id || !Array.isArray(result.order.items)) {
    throw new Error('Não foi possível confirmar o registro do pedido. Tente novamente.');
  }
  return createDirectCheckout(result.order.items, result.order.total_amount, result.order.id, result.order.customer_name);
}
