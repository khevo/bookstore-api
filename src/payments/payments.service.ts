import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async initiate(userId: number, orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
    });

    if (!order) throw new NotFoundException(`Order #${orderId} not found`);

    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(
        `Order #${orderId} is already ${order.status.toLowerCase()}`,
      );
    }

    const mockPaymentReference = `mock_pay_${Date.now()}_${orderId}`;

    return {
      orderId,
      total: order.total,
      currency: 'usd',
      reference: mockPaymentReference,
      message: 'Payment initiated. Confirm to complete.',
    };
  }

  async confirm(userId: number, orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
    });

    if (!order) throw new NotFoundException(`Order #${orderId} not found`);

    if (order.status === OrderStatus.PAID) {
      throw new BadRequestException(`Order #${orderId} is already paid`);
    }

    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException(`Order #${orderId} has been cancelled`);
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.PAID },
      include: { items: { include: { book: true } } },
    });

    return {
      message: 'Payment confirmed. Order is now PAID.',
      order: updated,
    };
  }

  async cancel(userId: number, orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
    });

    if (!order) throw new NotFoundException(`Order #${orderId} not found`);

    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(
        `Only pending orders can be cancelled. This order is ${order.status.toLowerCase()}`,
      );
    }

    const items = await this.prisma.orderItem.findMany({
      where: { orderId },
    });

    return this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        await tx.book.update({
          where: { id: item.bookId },
          data: { stock: { increment: item.quantity } },
        });
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.CANCELLED },
      });

      return {
        message: 'Order cancelled and stock restored.',
        order: updated,
      };
    });
  }
}
