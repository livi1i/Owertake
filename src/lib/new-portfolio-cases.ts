import {projectUrl} from './project-url.ts';
import type {PortfolioProject} from './portfolio';

export const newPortfolioCases = [
  {slug:'pskovskiy-holod',title:'Псковский холод',category:'Сайты',description:'Продажа, монтаж и сервис холодильного оборудования',url:'https://holod60.ru/',confirmed:true},
  {slug:'medny-kaper',title:'Медный Капер',category:'Сайты',description:'Ремонт и обслуживание профессионального кофейного оборудования',url:'https://kapercoffeeservice.ru/',confirmed:true},
] satisfies PortfolioProject[];

export function withNewPortfolioCases(projects:PortfolioProject[]) {
  const match=(project:PortfolioProject)=>newPortfolioCases.find(item=>
    item.slug===project.slug || projectUrl(item.url)?.hostname===projectUrl(project.url)?.hostname.replace(/^www\./,''));
  return [...projects.filter(project=>!match(project)),...newPortfolioCases];
}
