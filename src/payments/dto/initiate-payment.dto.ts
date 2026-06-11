import { IsInt, Min } from 'class-validator';

export class InitiatePaymentDto {
  @IsInt()
  @Min(1)
  orderId: number;
}
