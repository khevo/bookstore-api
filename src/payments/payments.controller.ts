import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('initiate')
  initiate(
    @CurrentUser() user: { id: number },
    @Body() dto: InitiatePaymentDto,
  ) {
    return this.paymentsService.initiate(user.id, dto.orderId);
  }

  @Post('confirm/:orderId')
  confirm(
    @CurrentUser() user: { id: number },
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.paymentsService.confirm(user.id, orderId);
  }

  @Post('cancel/:orderId')
  cancel(
    @CurrentUser() user: { id: number },
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.paymentsService.cancel(user.id, orderId);
  }
}
