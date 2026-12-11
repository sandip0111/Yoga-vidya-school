import { Component } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { s3Bucket } from '../../enum/s3Bucket';
import { BannerComponent } from '../banner/banner.component';
import { WebapiService } from '../../webapi.service';
import { routeEnum } from '../../enum/routes';
import { Router } from '@angular/router';
import { feesDto } from '../rishikesh/pricing/pricing.component';

@Component({
  selector: 'app-pranic-purification',
  imports: [BannerComponent, CurrencyPipe],
  templateUrl: './pranic-purification.html',
  styleUrl: './pranic-purification.css',
})
export class PranicPurification {
  routEnum = routeEnum;
  s3Bucket = s3Bucket;
  pranaArambhFees: feesDto[] = [];
  pranicPurificationIFees: feesDto[] = [];
  pranicPurificationIIFees: feesDto[] = [];
  pranicBodhFees: feesDto[] = [];
  swaraSadhanaFees: feesDto[] = [];

  constructor(
    private webapiService: WebapiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.getCourseBySlug(routeEnum.pranOnlinePranaArambh);
    this.getCourseBySlug(routeEnum.pranicPurificationI);
    this.getCourseBySlug(routeEnum.pranicPurificationII);
    this.getCourseBySlug(routeEnum.pranayamaCertification);
    this.getCourseBySlug(routeEnum.sa);
  }

  getCourseBySlug(slug: string) {
    let data = {
      slug: slug,
    };
    this.webapiService.getCourseById(data).subscribe({
      next: (res: any) => {
        if (res.data?.length > 0 && res.data[0].feeInfo?.length > 0) {
          const fees = res.data[0].feeInfo[0].data;
          switch (slug) {
            case routeEnum.pranOnlinePranaArambh:
              this.pranaArambhFees = fees;
              break;
            case routeEnum.pranicPurificationI:
              this.pranicPurificationIFees = fees;
              break;
            case routeEnum.pranicPurificationII:
              this.pranicPurificationIIFees = fees;
              break;
            case routeEnum.pranayamaCertification:
              this.pranicBodhFees = fees;
              break;
            case routeEnum.sa:
              this.swaraSadhanaFees = fees;
              break;
          }
        }
      },
      error: () => {},
    });
  }

  goToLink(pageLink: string) {
    this.router.navigate([pageLink]);
  }
}
