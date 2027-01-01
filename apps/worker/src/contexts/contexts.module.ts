import { Module, type Type } from "@nestjs/common";
import { HistoryModule } from "./history/history.module";

const CONTEXT_MODULES: Type[] = [HistoryModule];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
