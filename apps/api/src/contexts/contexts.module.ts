import { Module, type Type } from "@nestjs/common";
import { BoardModule } from "./board/board.module";
import { RepositoriesModule } from "./repositories/repositories.module";

const CONTEXT_MODULES: Type[] = [RepositoriesModule, BoardModule];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
