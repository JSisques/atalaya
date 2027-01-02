import type { ProjectCurrentVersionMcpResponseDto } from "@/contexts/projects/transport/mcp/dtos/project-current-version-mcp-response/project-current-version-mcp.response.dto";
import type { ProjectReleaseMcpResponseDto } from "@/contexts/projects/transport/mcp/dtos/project-release-mcp-response/project-release-mcp.response.dto";
import type { ProjectTagMcpResponseDto } from "@/contexts/projects/transport/mcp/dtos/project-tag-mcp-response/project-tag-mcp.response.dto";

export class ProjectMcpResponseDto {
  id!: string;
  name!: string;
  url!: string;
  currentVersion!: ProjectCurrentVersionMcpResponseDto | null;
  releases!: ProjectReleaseMcpResponseDto[];
  tags!: ProjectTagMcpResponseDto[];
}
