import { Module, type Type } from "@nestjs/common";

const CONTEXT_MODULES: Type[] = [];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
