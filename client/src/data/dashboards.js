// Sidebar menus of visualisasi.php and eksplorasi.php.
// Each item opens a Power BI / Fabric report in the iframe.
// `url` is either one URL or { bm, en } when the report has two language versions.

export const VISUALISASI_MENU = [
  {
    "id": "penawaran",
    "bm": "PENAWARAN BURUH",
    "en": "LABOUR SUPPLY",
    "items": [
      {
        "bm": "Statistik Utama Tenaga Buruh",
        "en": "Principal Statistics of Labour Force",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZjhiMjQ4ZGYtNDk3NC00MmMwLWFlNzktZGE1OTc2YWUxYjFjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNzgyZjIxOTUtMmQ3Yy00NzRmLWEwYjctOTkwYTAwOTYwMGYyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Statistik Utama Tenaga Buruh"
      },
      {
        "bm": "Tenaga Buruh",
        "en": "Labour Force",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMGI1ZTkzMTItYTM1Zi00NTY1LWI0MjAtYzk0M2NiNTFhMmU4IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMjdkZDliZmYtY2UzMC00NWVmLWI2MGMtOGQzNTUwODJjMjI4IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Tenaga Buruh"
      },
      {
        "bm": "Penduduk Bekerja",
        "en": "Employed Person",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMmE0NDQ0YTItZDkxZS00YjJlLWJjNDMtYmM1YTI3ZjU4ZDdhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=ee454854d000928ad700",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMjUwM2RiNzgtMDVjOC00YmNhLTkwNWQtNDliN2I4MzlkNjFlIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Penduduk Bekerja"
      },
      {
        "bm": "Penganggur",
        "en": "Unemployed",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZjAzZGIyNjgtYzVjNC00OGUyLTkwMGMtOTIwMTJhZWU4ZmY3IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNmFmZDdkMjMtM2U3OS00Y2MyLTgwMDktYTg3OTVjODZkNjE5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Penganggur"
      },
      {
        "bm": "Luar Tenaga Buruh",
        "en": "Outside Labour Force",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiNmMzMzY1YzctNjEwOS00OGU3LTljZTUtYjA5YjJkOWFmNGY3IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNjkxMDk5YjMtOGNmNS00ZDY0LWFkMjItZTY0M2Q0YTNlODM3IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Luar Tenaga Buruh"
      },
      {
        "bm": "Belia",
        "en": "Youth",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMzRhMzhiODItMzY3Yi00YTFhLWI2YjItZGNhNTM4OWNhNzA1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=c2594c35ee00807b6781",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYzhhYTZhYjQtNTk5Yy00NDAxLWEzMzEtNzA1NWIxNjZmNjJhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=c2594c35ee00807b6781"
        },
        "tema": "PENAWARAN BURUH",
        "indikator": "Belia"
      },
      {
        "bm": "Institut Latihan/ Pendidikan",
        "en": "Training/ Education Institute",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiNzA1YmFmM2UtYjdkYS00NDE5LThhZGMtZTMyNDFlMmRiY2Y2IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=a84bcc3a533023b3e93e",
        "tema": "PENAWARAN BURUH",
        "indikator": "Institut Latihan/ Pendidikan"
      }
    ]
  },
  {
    "id": "permintaan",
    "bm": "PERMINTAAN BURUH",
    "en": "LABOUR DEMAND",
    "items": [
      {
        "bm": "Statistik Utama Guna Tenaga",
        "en": "Principal Statistics of Employment",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMWMwYzgzN2UtYmUxNC00ZTRhLWI5MjgtZGM2NGZjNDA4ZGI1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMDBlZTc3ODQtOWY5ZC00ZGY5LWFjYmMtZmFkY2RmYTA3MzQyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PERMINTAAN BURUH",
        "indikator": "Statistik Utama Guna Tenaga"
      },
      {
        "bm": "Pertubuhan",
        "en": "Establishment",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiYWYwYWIxYmYtYmQzNC00YTcyLWI4ZmEtODk1MDNkYjY1NTJjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=3a521791f1f7e45e4eb6",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMWY0MTJkNTktMjkyMy00YjU3LTkzYzQtYjg1ZGIyNGRlZTI1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=2f0356d16e2e70e3f9a8"
        },
        "tema": "PERMINTAAN BURUH",
        "indikator": "Pertubuhan"
      },
      {
        "bm": "Pekerjaan",
        "en": "Job",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMjJiYTFhZjgtNmRhMi00Y2MyLWFjZWEtYmE0ZjIzMGU0YmIyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYzYyNWQzYjktYTk3ZC00NDY5LTljNjktN2Y1ZTRmNzA1OGU5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=2e583a3b54979bb57d4c"
        },
        "tema": "PERMINTAAN BURUH",
        "indikator": "Pekerjaan"
      }
    ]
  },
  {
    "id": "produktiviti",
    "bm": "PRODUKTIVITI BURUH",
    "en": "LABOUR PRODUCTIVITY",
    "items": [
      {
        "bm": "Produktiviti Buruh per Pekerja",
        "en": "Labour Productivity per Employment",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiNzZjODRhYTYtZTUwMS00NDA3LTkwNzItZmZlNTUyOTEyNDhjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNDIzY2Q1N2MtZWEzOS00N2JiLWIxZmUtMzdhY2FiZmRiYzkzIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "Produktiviti Buruh per Pekerja"
      },
      {
        "bm": "Produktiviti Buruh per Jam Bekerja",
        "en": "Labour Productivity per Hour Worked",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiZTVlM2IyMDgtMGM3My00ZjAyLWIwNTktNGE3NjI0OWExMjk1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNTJlYjJkNzUtMTA0YS00OTA4LTk5OGMtMmY0YjUzZjA1NDJmIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "Produktiviti Buruh per Jam Bekerja"
      },
      {
        "bm": "Jam Bekerja",
        "en": "Hours Worked",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiYjM0NjYyZjUtNjlhYi00NmEyLWFlYzItMTY1NzZiMjE4NmUyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNjEzYjVjN2YtOGUxZC00ZWMyLTg0ZDMtNWFhN2VmNGNjYmZhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "Jam Bekerja"
      },
      {
        "bm": "Purata Jam Bekerja Tahunan",
        "en": "Average Annual Hours Worked",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiYmI3Mzc5NWUtYjU3OS00MjRlLTgwYzktODVlMjhiMjdjMjJkIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=274ec8a1703d5c40db15",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMjY4YThmNjgtNDVhMy00ZWIzLTllZjMtNzc2ODY0MDZhNTJhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "Purata Jam Bekerja Tahunan"
      },
      {
        "bm": "Pampasan Pekerja",
        "en": "Compensation of Employees",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiYWY2Y2U4OWMtY2VhNy00Nzg0LTljNWYtYjA5N2EzMzU3MmNkIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNjgxZTcwNGEtNjdhYi00ZjgwLThjZDQtYTJiY2E1NzQ3NjA2IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "Pampasan Pekerja"
      },
      {
        "bm": "KDNK",
        "en": "GDP",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiMzkyZDM5MDktNmNmNy00YTQ1LWFmZWEtZWIxZjZkZjAyMzIzIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNDYyMWY1OTktYTNhOS00YTBlLTlhMTYtNTBlYjI5MTkyMTUzIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "PRODUKTIVITI",
        "indikator": "KDNK"
      }
    ]
  },
  {
    "id": "siswazah",
    "bm": "SISWAZAH",
    "en": "GRADUATES",
    "items": [
      {
        "bm": "Siswazah",
        "en": "Graduates",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiNjc0N2EwY2QtY2E4My00YmRmLTg4NzQtYzNmMTU3MDYyZmM1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMTAyZjU5YWQtNmNkZS00ZjcxLTk0ODUtMmVlNzU2MzE0MmFkIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SISWAZAH",
        "indikator": "Siswazah"
      },
      {
        "bm": "Kemasukan Pelajar",
        "en": "Student Intake",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMGI4OTk1ZTgtYzI1OS00YjhhLWE1NmItZDYwMjFlMzVjMDhmIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYzc0ZDJlNDEtNTk5ZS00MGYzLWFjMDEtZWEyYTlkMDc0MjcyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SISWAZAH",
        "indikator": "Kemasukan Pelajar"
      },
      {
        "bm": "Keluaran Pelajar",
        "en": "Student Output",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMjAyNzQ4NTItM2VhOC00ZjNmLTlhY2YtZTQxYzM5ZTdmZWIyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYWI5ZjVhNmQtZDk4Zi00YzIxLWJiMzYtZmM4MDI2MmUyMzFlIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SISWAZAH",
        "indikator": "Keluaran Pelajar"
      },
      {
        "bm": "Enrolmen Pelajar",
        "en": "Student Enrolment",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZDY4MTA3OGYtYjljMC00MjgwLWJjYWMtODIyYTQyNzZhOWMyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiY2E1ZjJmOGUtODRhZi00MjliLWFkNDYtZWVkYWU0NWM5NWM3IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SISWAZAH",
        "indikator": "Enrolmen Pelajar"
      }
    ]
  },
  {
    "id": "informal",
    "bm": "SEKTOR INFORMAL",
    "en": "INFORMAL SECTOR",
    "items": [
      {
        "bm": "Guna Tenaga dalam Sektor Informal",
        "en": "Employment in Informal Sector",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZjMxNDRiNzktY2JmMC00MDkxLTgxZTQtNjg4OWI4MmE4ZDQ2IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiZmZiMjU5MmItZDgwOC00M2Y2LWE4YjItZmZiYTYwMTdkNjk1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SEKTOR INFORMAL",
        "indikator": "Guna Tenaga dalam Sektor Informal"
      },
      {
        "bm": "Pekerjaan Informal",
        "en": "Informal Employment",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiOWNiNDU1YzMtMWM0Ny00MDQwLWJkOWEtOTMzY2Y2MWI0NGQzIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiZTVhOGQ3OTMtNjEyZC00Mzk1LWI3MmUtNjRkYmU5ZjgwOTU3IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SEKTOR INFORMAL",
        "indikator": "Pekerjaan Informal"
      }
    ]
  },
  {
    "id": "kos",
    "bm": "KOS BURUH",
    "en": "LABOUR COST",
    "items": [
      {
        "bm": "Gaji & Upah",
        "en": "Salaries & Wages",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZDcxMjdkYjctY2M4Yi00ZTdkLWFhNTItOGE0NGU2MTQ3NDBlIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNzA5ZjJiZWItMzYxMC00ZGY4LTk1YjEtMGRmYTgzNjFmNTVhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=16be5d2b203ba39f0975"
        },
        "tema": "KOS BURUH",
        "indikator": "Gaji & Upah"
      },
      {
        "bm": "Upah Pekerja (Sektor Formal)",
        "en": "Employees Wages (Formal Sector)",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZGY5MDk0N2EtOTczNC00ZmM4LWI4ZDMtY2IyZDAxYmYzYjNjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=096e287445deb2c0c217",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiZTkwNzFiNzctZTdkOC00NzEzLTk0MDAtMWNmOTU1MzRjZjU4IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=57aefea4ac71e8d35396"
        },
        "tema": "KOS BURUH",
        "indikator": "Upah Pekerja (Sektor Formal)"
      },
      {
        "bm": "E-Dagang",
        "en": "E-Commerce",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiZGI1YjEyNDItMDEyMi00MWE2LThhNDYtZTlkOWJmYmIyYTkwIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=95b7d170c7b449b689b9",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYjI3YTNiZjUtMzg5Ny00YjljLWJiMDctNTljYmRlNDUxOGM5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "KOS BURUH",
        "indikator": "E-Dagang"
      },
      {
        "bm": "Pekerja Bergaji",
        "en": "Paid Employees",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiNzZkMzIxMmItNGQyNy00YmQ1LWFlNDktOWIyYTc3MWJmMGE4IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiNjUyN2FkOGItNWM2My00YjYyLWI1NGYtZWU4YmUwMTcxMzdkIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=464aa011a481c447b105"
        },
        "tema": "KOS BURUH",
        "indikator": "Pekerja Bergaji"
      }
    ]
  },
  {
    "id": "pmks",
    "bm": "PMKS",
    "en": "MSME",
    "items": [
      {
        "bm": "Guna Tenaga PMKS",
        "en": "MSME Employment",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMTljNzJkMjgtY2VmNy00M2IzLTkzNTAtNGI2NzEwMDdjNGU5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=99148fc2d2a487660b5b",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiOTk1ODUyMTktZDk0My00NzZlLTk1OWUtNTkxYTkxZTQ3YjUwIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=99148fc2d2a487660b5b"
        },
        "tema": "PMKS",
        "indikator": "Guna Tenaga PMKS"
      }
    ]
  },
  {
    "id": "sdg",
    "bm": "SDG",
    "en": "SDG",
    "items": [
      {
        "bm": "Matlamat 1: Tiada Kemiskinan",
        "en": "Goal 1: No Poverty",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiYWRmZDFkOWUtYTAwOC00YzU1LTkzZjgtNzE3NTdjMWRlNzdiIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=600479c7403bac302dc8",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMmYwYTg3MWEtNGMxOS00NDZkLTgzNDEtNzg4MjQxYzliZDU5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=600479c7403bac302dc8"
        },
        "tema": "SDG",
        "indikator": "Matlamat 1: Tiada Kemiskinan"
      },
      {
        "bm": "Matlamat 2: Kelaparan Sifar",
        "en": "Goal 2: Zero Hunger",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiNWE4NTRhMzctNjZkOS00NDczLWI4NjUtYTUyOWIzYTVhNDYyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiMmM4MGI2NDYtZTFkOC00N2MwLWE3YmEtN2NjZjJlNDJjNmRlIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SDG",
        "indikator": "Matlamat 2: Kelaparan Sifar"
      },
      {
        "bm": "Matlamat 5: Kesaksamaan Jantina",
        "en": "Goal 5: Gender Equality",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMGM0ODk4ZDYtZTljZC00Y2QwLThjNGMtOTg3NjMyMDJkMWUzIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=600479c7403bac302dc8",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiOWNlMzNkNGUtOTI2Yi00Yjk1LWJiYzctMzMyNmE5MTFhMGYyIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SDG",
        "indikator": "Matlamat 5: Kesaksamaan Jantina"
      },
      {
        "bm": "Matlamat 8: Pekerjaan Sesuai dan Pembangunan Ekonomi",
        "en": "Goal 8: Decent Work and Economic Growth",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiYzI3MjQ1MmMtNWFjNi00MGYwLTlhNTQtNTQ0NmRlMjQ5ZjZhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=285177608aa1587623cb",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiYjBiMjhiYjEtYzY3OC00M2FlLWE3N2UtZjhjNjRjMjVlMTk5IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "SDG",
        "indikator": "Matlamat 8: Pekerjaan Sesuai dan Pembangunan Ekonomi"
      },
      {
        "bm": "Matlamat 9: Industri, Inovasi dan Prasarana",
        "en": "Goal 9: Industry, Innovation and Infrastructure",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiYzNhODA1MGYtMDE1OC00ZTEzLWExNjEtNTRhODM4ZDc3ZGY4IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=3942143a5708e20a0113",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiZTM0NTkzNDUtNjg0Ni00Nzg4LTg1YzYtODViNTgzZGY0MzY2IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=3942143a5708e20a0113"
        },
        "tema": "SDG",
        "indikator": "Matlamat 9: Industri, Inovasi dan Prasarana"
      },
      {
        "bm": "Matlamat 10: Ketidaksamaan yang Kurang",
        "en": "Goal 10: Reduced Inequalities",
        "url": {
          "bm": "https://app.powerbi.com/view?r=eyJrIjoiMmMxMWE3NTMtMjAwMi00NGYzLWEyNzgtNzMxZjUzODliZmY1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=600479c7403bac302dc8",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiY2Q0ZDMwY2MtMjM2YS00Y2NmLWIwYTYtODYxNTgzNGFhMDc0IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=600479c7403bac302dc8"
        },
        "tema": "SDG",
        "indikator": "Matlamat 10: Ketidaksamaan yang Kurang"
      }
    ]
  },
  {
    "id": "khas",
    "bm": "EDISI KHAS",
    "en": "SPECIAL EDITION",
    "items": [
      {
        "bm": "MyLabourTrail",
        "en": "MyLabourTrail",
        "url": {
          "bm": "https://app.fabric.microsoft.com/view?r=eyJrIjoiM2ZjMjM0MjktMjJkZS00NDZiLTg2ZDMtMmM2ZmFlYmFlOWRiIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
          "en": "https://app.powerbi.com/view?r=eyJrIjoiZjM3OWNmNTYtYmVhOS00MTcwLTg5MDUtZGRiNDJkYzdmZTRjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D"
        },
        "tema": "EDISI KHAS",
        "indikator": "MyLabourTrail"
      }
    ]
  }
];

// Breadcrumb dictionary from visualisasi.php
export const VISUALISASI_TRANSLATIONS = {
  "bm": {
    "modul": "MODUL INTERAKTIF",
    "page": "VISUALISASI",
    "PENAWARAN BURUH": "PENAWARAN BURUH",
    "PERMINTAAN BURUH": "PERMINTAAN BURUH",
    "PRODUKTIVITI": "PRODUKTIVITI",
    "SISWAZAH": "SISWAZAH",
    "SEKTOR INFORMAL": "SEKTOR INFORMAL",
    "KOS BURUH": "KOS BURUH",
    "PMKS": "PMKS",
    "SDG": "SDG",
    "EDISI KHAS": "EDISI KHAS",
    "Statistik Utama Tenaga Buruh": "Statistik Utama Tenaga Buruh",
    "Tenaga Buruh": "Tenaga Buruh",
    "Penduduk Bekerja": "Penduduk Bekerja",
    "Penganggur": "Penganggur",
    "Luar Tenaga Buruh": "Luar Tenaga Buruh",
    "Belia": "Belia",
    "Institut Latihan/ Pendidikan": "Institut Latihan/ Pendidikan",
    "Statistik Utama Guna Tenaga": "Statistik Utama Guna Tenaga",
    "Pertubuhan": "Pertubuhan",
    "Pekerjaan": "Pekerjaan",
    "Produktiviti Buruh per Pekerja": "Produktiviti Buruh per Pekerja",
    "Produktiviti Buruh per Jam Bekerja": "Produktiviti Buruh per Jam Bekerja",
    "Jam Bekerja": "Jam Bekerja",
    "Purata Jam Bekerja Tahunan": "Purata Jam Bekerja Tahunan",
    "Pampasan Pekerja": "Pampasan Pekerja",
    "KDNK": "KDNK",
    "Kemasukan Pelajar": "Kemasukan Pelajar",
    "Keluaran Pelajar": "Keluaran Pelajar",
    "Enrolmen Pelajar": "Enrolmen Pelajar",
    "Guna Tenaga dalam Sektor Informal": "Guna Tenaga dalam Sektor Informal",
    "Pekerjaan Informal": "Pekerjaan Informal",
    "Gaji & Upah": "Gaji & Upah",
    "Upah Pekerja (Sektor Formal)": "Upah Pekerja (Sektor Formal)",
    "E-Dagang": "E-Dagang",
    "Pekerja Bergaji": "Pekerja Bergaji",
    "Guna Tenaga PMKS": "Guna Tenaga PMKS",
    "Matlamat 1: Tiada Kemiskinan": "Matlamat 1: Tiada Kemiskinan",
    "Matlamat 2: Kelaparan Sifar": "Matlamat 2: Kelaparan Sifar",
    "Matlamat 5: Kesaksamaan Jantina": "Matlamat 5: Kesaksamaan Jantina",
    "Matlamat 8: Pekerjaan Sesuai dan Pembangunan Ekonomi": "Matlamat 8: Pekerjaan Sesuai dan Pembangunan Ekonomi",
    "Matlamat 9: Industri, Inovasi dan Prasarana": "Matlamat 9: Industri, Inovasi dan Prasarana",
    "Matlamat 10: Ketidaksamaan yang Kurang": "Matlamat 10: Ketidaksamaan yang Kurang",
    "MyLabourTrail": "MyLabourTrail"
  },
  "en": {
    "modul": "INTERACTIVE MODULE",
    "page": "VISUALIZATION",
    "PENAWARAN BURUH": "LABOUR SUPPLY",
    "PERMINTAAN BURUH": "LABOUR DEMAND",
    "PRODUKTIVITI": "PRODUCTIVITY",
    "SISWAZAH": "GRADUATES",
    "Siswazah": "Graduates",
    "SEKTOR INFORMAL": "INFORMAL SECTOR",
    "KOS BURUH": "LABOUR COST",
    "PMKS": "MSME",
    "SDG": "SDG",
    "EDISI KHAS": "SPECIAL EDITION",
    "Statistik Utama Tenaga Buruh": "Principal Statistics of Labour Force",
    "Tenaga Buruh": "Labour Force",
    "Penduduk Bekerja": "Employed Person",
    "Penganggur": "Unemployed",
    "Luar Tenaga Buruh": "Outside Labour Force",
    "Belia": "Youth",
    "Institut Latihan/ Pendidikan": "Training/ Education Institute",
    "Statistik Utama Guna Tenaga": "Principal Statistics of Employment",
    "Pertubuhan": "Establishment",
    "Pekerjaan": "Job",
    "Produktiviti Buruh per Pekerja": "Labour Productivity per Employment",
    "Produktiviti Buruh per Jam Bekerja": "Labour Productivity per Hour Worked",
    "Jam Bekerja": "Hours Worked",
    "Purata Jam Bekerja Tahunan": "Average Annual Hours Worked",
    "Pampasan Pekerja": "Compensation of Employees",
    "KDNK": "GDP",
    "Kemasukan Pelajar": "Student Intake",
    "Keluaran Pelajar": "Student Output",
    "Enrolmen Pelajar": "Student Enrolment",
    "Guna Tenaga dalam Sektor Informal": "Employment in Informal Sector",
    "Pekerjaan Informal": "Informal Employment",
    "Gaji & Upah": "Salaries & Wages",
    "Upah Pekerja (Sektor Formal)": "Employees Wages (Formal Sector)",
    "E-Dagang": "E-Commerce",
    "Pekerja Bergaji": "Paid Employees",
    "Guna Tenaga PMKS": "MSME Employment",
    "Matlamat 1: Tiada Kemiskinan": "Goal 1: No Poverty",
    "Matlamat 2: Kelaparan Sifar": "Goal 2: Zero Hunger",
    "Matlamat 5: Kesaksamaan Jantina": "Goal 5: Gender Equality",
    "Matlamat 8: Pekerjaan Sesuai dan Pembangunan Ekonomi": "Goal 8: Decent Work and Economic Growth",
    "Matlamat 9: Industri, Inovasi dan Prasarana": "Goal 9: Industry, Innovation and Infrastructure",
    "Matlamat 10: Ketidaksamaan yang Kurang": "Goal 10: Reduced Inequalities",
    "MyLabourTrail": "MyLabourTrail"
  }
};

export const EKSPLORASI_MENU = [
  {
    "id": "penawaran",
    "bm": "PENAWARAN BURUH",
    "en": "LABOUR SUPPLY",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.fabric.microsoft.com/view?r=eyJrIjoiYTFmNmVmZmYtMGNjYy00ODc2LTkzNGUtMmZmNTJlYjMyYmZiIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
        "tema": "PENAWARAN",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=penawaran",
        "tema": "PENAWARAN",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "permintaan",
    "bm": "PERMINTAAN BURUH",
    "en": "LABOUR DEMAND",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiNTdjNWZkMTQtMTJjYy00ZDhhLTkyYTctMTRkYzdlZmE4OGVhIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=5bb45ab4bed87607bc4c",
        "tema": "PERMINTAAN",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=permintaan",
        "tema": "PERMINTAAN",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "produktiviti",
    "bm": "PRODUKTIVITI BURUH",
    "en": "LABOUR PRODUCTIVITY",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiZjUyNTgzZWQtNGMyOS00OTMzLWI5OTUtNjZmOGVkM2QxNmJjIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=2e8454acdfff582ed162",
        "tema": "PRODUKTIVITI",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=produktiviti",
        "tema": "PRODUKTIVITI",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "siswazah",
    "bm": "SISWAZAH",
    "en": "GRADUATES",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiM2Y2ZjJiOTQtMjFhMS00Njc4LWI5N2EtM2RlOWM5MjEyN2JlIiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D",
        "tema": "SISWAZAH",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=siswazah",
        "tema": "SISWAZAH",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "informal",
    "bm": "SEKTOR INFORMAL",
    "en": "INFORMAL SECTOR",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiZDE2NzhiYmQtZjAyMS00NGI3LThlMTUtYWQ2ODRmYTYxMzU0IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=a4040988752b3d3846ae",
        "tema": "INFORMAL",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=informal",
        "tema": "INFORMAL",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "kos",
    "bm": "KOS BURUH",
    "en": "LABOUR COST",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiMzkxZTc0OTItMDI2Ni00YWEwLTk0NTAtYTU3NTgxZmM5NTE1IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=8e86a1c79409c500d03d",
        "tema": "KOS",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=kos",
        "tema": "KOS",
        "indikator": "Metadata"
      }
    ]
  },
  {
    "id": "pmks",
    "bm": "PMKS",
    "en": "MSME",
    "items": [
      {
        "bm": "Preview Data",
        "en": "Preview Data",
        "url": "https://app.powerbi.com/view?r=eyJrIjoiNWE1ZjhmODItNTZjYS00NTQ1LWJkYTItMjdjZWU1ZjQ3NDA0IiwidCI6ImQ1MzEwOGRmLWQwN2MtNGQ3OS1iYWJkLWJhN2NhN2NjODdlZCIsImMiOjEwfQ%3D%3D&pageName=6fd794c83f06d1f37e92",
        "tema": "PMKS",
        "indikator": "Preview Data"
      },
      {
        "bm": "Metadata",
        "en": "Metadata",
        "url": "metadata.html?tema=pmks",
        "tema": "PMKS",
        "indikator": "Metadata"
      }
    ]
  }
];

// Breadcrumb dictionary from eksplorasi.php
export const EKSPLORASI_TRANSLATIONS = {
  "bm": {
    "breadcrumb-base": "MODUL INTERAKTIF > EKSPLORASI",
    "PENAWARAN": "PENAWARAN BURUH",
    "PERMINTAAN": "PERMINTAAN BURUH",
    "PRODUKTIVITI": "PRODUKTIVITI BURUH",
    "SISWAZAH": "SISWAZAH",
    "INFORMAL": "SEKTOR INFORMAL",
    "KOS": "KOS BURUH",
    "PMKS": "PMKS"
  },
  "en": {
    "breadcrumb-base": "INTERACTIVE MODULE > EXPLORATION",
    "PENAWARAN": "LABOUR SUPPLY",
    "PERMINTAAN": "LABOUR DEMAND",
    "PRODUKTIVITI": "LABOUR PRODUCTIVITY",
    "SISWAZAH": "GRADUATES",
    "INFORMAL": "INFORMAL SECTOR",
    "KOS": "LABOUR COST",
    "PMKS": "MSME"
  }
};

export const GUIDE_VIDEO = 'https://drive.google.com/file/d/1Misbds6dX2XouNqAjA1Opjec-Z9lZu6E/preview';
export const GUIDE_PDF = 'https://drive.google.com/uc?export=download&id=1Misbds6dX2XouNqAjA1Opjec-Z9lZu6E';
