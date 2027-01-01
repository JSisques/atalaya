import { Module, type Type } from "@nestjs/common";
import { RepositoriesModule } from "./repositories/repositories.module";

const CONTEXT_MODULES: Type[] = [RepositoriesModule];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
