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
  pranicPurificationFees: feesDto[] = [];
  constructor(
    private webapiService: WebapiService,
    private router: Router
  ) {}
  ngOnInit(): void {
    this.getCourseBySlug(routeEnum.pranOnlinePranaArambh);
    this.getCourseBySlug(routeEnum.pranicPurification);
  }
  getCourseBySlug(slug: string) {
    let data = {
      slug: slug,
    };
    this.webapiService.getCourseById(data).subscribe({
      next: (res: any) => {
        const currentDate = new Date();
        if (res.data.length > 0) {
          if(slug == routeEnum.pranOnlinePranaArambh) {
            this.pranaArambhFees = res.data[0].feeInfo[0].data;
            console.log(this.pranaArambhFees)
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
