import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateOrderDto) {
    const bookIds = dto.items.map((i) => i.bookId);

    const books = await this.prisma.book.findMany({
      where: { id: { in: bookIds } },
    });

    if (books.length !== bookIds.length) {
      throw new NotFoundException('One or more books not found');
    }

    const bookMap = new Map(books.map((b) => [b.id, b]));

    let total = 0;
    for (const item of dto.items) {
      const book = bookMap.get(item.bookId)!;
      if (book.stock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for "${book.title}": requested ${item.quantity}, available ${book.stock}`,
        );
      }
      total += book.price * item.quantity;
    }

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          userId,
          total,
          items: {
            create: dto.items.map((item) => ({
              bookId: item.bookId,
              quantity: item.quantity,
              price: bookMap.get(item.bookId)!.price,
            })),
          },
        },
        include: { items: true },
      });

      for (const item of dto.items) {
        await tx.book.update({
          where: { id: item.bookId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      return order;
    });
  }

  findAll(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: { include: { book: true } } },
    });
  }

  async findOne(userId: number, orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: { include: { book: true } } },
    });
    if (!order) throw new NotFoundException(`Order #${orderId} not found`);
    return order;
  }
}
