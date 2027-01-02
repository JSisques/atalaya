import { ApiProperty } from "@nestjs/swagger";
import type { ProjectCurrentVersionRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-current-version-rest-response/project-current-version-rest.response.dto";
import { ProjectReleaseRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-release-rest-response/project-release-rest.response.dto";
import { ProjectTagRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-tag-rest-response/project-tag-rest.response.dto";

export class ProjectRestResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: "uri" })
  url!: string;

  // Written here and not by reference: in OpenAPI 3.0, `nullable` does not add
  // null to a referenced schema.
  @ApiProperty({
    type: "object",
    nullable: true,
    // Without it, the list below leaves the field itself out of the required ones.
    selfRequired: true,
    required: ["tag", "url", "date"],
    properties: {
      tag: { type: "string" },
      url: { type: "string", format: "uri" },
      date: { type: "string", format: "date-time" },
    },
    description:
      "The newest full release; else the newest prerelease; else the newest tag",
  })
  currentVersion!: ProjectCurrentVersionRestResponseDto | null;

  @ApiProperty({
    type: [ProjectReleaseRestResponseDto],
    description: "Newest first",
  })
  releases!: ProjectReleaseRestResponseDto[];

  @ApiProperty({
    type: [ProjectTagRestResponseDto],
    description: "Newest first",
  })
  tags!: ProjectTagRestResponseDto[];
}
